const jwt = require("jsonwebtoken");
const { isValidObjectId } = require("../utils/validators");

const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token found" });
  }

  const token = authHeader.split(" ")[1];
  if (!token || token === "undefined" || token === "null") {
    return res.status(401).json({ message: "Not authorized, invalid token" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.id || !isValidObjectId(decoded.id)) {
      return res.status(401).json({ message: "Token is invalid or expired" });
    }
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ message: "Token is invalid or expired" });
  }
};

module.exports = protect;
