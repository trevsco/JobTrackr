require("dotenv").config();
const fs = require("fs");
const path = require("path");
const createApp = require("./src/app");
const { connectDB, disconnectDB } = require("./src/db/connect");
const { seedDemoData } = require("./src/db/seed");

const PORT = process.env.PORT || 5000;
const app = createApp();

const isLocalhostUri = (uri = "") =>
  /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(uri.trim());

const startEmbeddedMongo = async () => {
  const { MongoMemoryServer } = require("mongodb-memory-server");
  const dbPath = path.join(__dirname, ".mongodb-data");
  fs.mkdirSync(dbPath, { recursive: true });

  try {
    return await MongoMemoryServer.create({
      instance: {
        dbPath,
        storageEngine: "wiredTiger",
      },
    });
  } catch (err) {
    // Fallback to ephemeral in-memory instance if lock file is held during hot-restart
    if (err.message && err.message.includes("DBPathInUse")) {
      console.warn(
        "Persistent local DB path is locked; starting ephemeral in-memory MongoDB..."
      );
      return await MongoMemoryServer.create();
    }
    throw err;
  }
};

const startServer = async () => {
  let memoryServer = null;

  try {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;

    if (process.env.USE_IN_MEMORY_DB === "true") {
      memoryServer = await startEmbeddedMongo();
      await connectDB(memoryServer.getUri());
      console.log("Connected to embedded local MongoDB");
    } else {
      try {
        await connectDB(
          uri,
          isLocalhostUri(uri) ? { serverSelectionTimeoutMS: 2500 } : {}
        );
        console.log("Connected to MongoDB");
      } catch (err) {
        if (process.env.NODE_ENV !== "production" && isLocalhostUri(uri)) {
          console.warn(
            "Local MongoDB service not running on 27017; starting embedded local MongoDB..."
          );
          memoryServer = await startEmbeddedMongo();
          await connectDB(memoryServer.getUri());
          console.log("Connected to embedded local MongoDB");
        } else {
          throw err;
        }
      }
    }

    if (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO !== "false") {
      const seedResult = await seedDemoData();
      if (seedResult.seeded) {
        console.log(`Seeded demo account: ${seedResult.email}`);
      }
    }

    const httpServer = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });

    const shutdown = async (signal) => {
      httpServer.close(async () => {
        await disconnectDB();
        if (memoryServer) {
          await memoryServer.stop();
        }
        if (signal === "SIGUSR2") {
          process.kill(process.pid, "SIGUSR2");
        } else {
          process.exit(0);
        }
      });
    };

    process.once("SIGINT", () => shutdown("SIGINT"));
    process.once("SIGTERM", () => shutdown("SIGTERM"));
    process.once("SIGUSR2", () => shutdown("SIGUSR2"));
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
};

startServer();
