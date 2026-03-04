// services/linkedin.js

const axios = require("axios");
const { getConfig } = require("../db/database");

exports.publish = async (imageUrl, caption) => {
  const token = getConfig("LINKEDIN_ACCESS_TOKEN");
  const authorUrn = getConfig("LINKEDIN_AUTHOR_URN");

  if (!token) throw new Error("LinkedIn access token not configured.");
  if (!authorUrn) throw new Error("LinkedIn Author URN not configured.");

  await axios.post(
    "https://api.linkedin.com/v2/ugcPosts",
    {
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: caption },
          shareMediaCategory: "NONE",
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
};
