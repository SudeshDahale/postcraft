// services/twitter.js

const axios = require("axios");
const { getConfig } = require("../db/database");

exports.publish = async (imageUrl, caption) => {
  const bearerToken = getConfig("TWITTER_BEARER_TOKEN");

  if (!bearerToken) throw new Error("Twitter Bearer Token not configured.");

  await axios.post(
    "https://api.twitter.com/2/tweets",
    { text: caption.slice(0, 280) }, // Twitter character limit
    {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        "Content-Type": "application/json",
      },
    }
  );
};
