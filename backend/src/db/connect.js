const mongoose = require("mongoose");

const connectDB = async (
  uri = process.env.MONGODB_URI || process.env.MONGO_URI,
  options = {}
) => {
  if (!uri) {
    throw new Error("MONGODB_URI is not configured in environment variables.");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const conn = await mongoose.connect(uri, options);
  return conn.connection;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = { connectDB, disconnectDB };
