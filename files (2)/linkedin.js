// services/linkedin.js
const axios = require("axios");
const { getUserConfig } = require("../db/database");

exports.publish = async (userId, imageUrl, caption) => {
  const token = getUserConfig(userId, "LINKEDIN_ACCESS_TOKEN");
  const authorUrn = getUserConfig(userId, "LINKEDIN_AUTHOR_URN");
  if (!token) throw new Error("LinkedIn access token not configured.");
  if (!authorUrn) throw new Error("LinkedIn Author URN not configured.");
  await axios.post("https://api.linkedin.com/v2/ugcPosts", {
    author: authorUrn,
    lifecycleState: "PUBLISHED",
    specificContent: { "com.linkedin.ugc.ShareContent": { shareCommentary: { text: caption }, shareMediaCategory: "NONE" } },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
  }, { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
};
