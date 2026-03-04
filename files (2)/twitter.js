// services/twitter.js
const axios = require("axios");
const { getUserConfig } = require("../db/database");

exports.publish = async (userId, imageUrl, caption) => {
  const bearerToken = getUserConfig(userId, "TWITTER_BEARER_TOKEN");
  if (!bearerToken) throw new Error("Twitter Bearer Token not configured.");
  await axios.post("https://api.twitter.com/2/tweets", { text: caption.slice(0, 280) }, {
    headers: { Authorization: `Bearer ${bearerToken}`, "Content-Type": "application/json" },
  });
};
