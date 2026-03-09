const axios = require("axios");
require("dotenv").config();

/* ================================
   LINKEDIN PUBLISH
   Fix: properly uploads image and attaches it to the post
================================ */

exports.publish = async (mediaUrl, caption) => {

  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const authorUrn = process.env.LINKEDIN_AUTHOR_URN;

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-Restli-Protocol-Version": "2.0.0"
  };

  // If no media URL, post text-only
  if (!mediaUrl) {
    await axios.post(
      "https://api.linkedin.com/v2/ugcPosts",
      {
        author: authorUrn,
        lifecycleState: "PUBLISHED",
        specificContent: {
          "com.linkedin.ugc.ShareContent": {
            shareCommentary: { text: caption },
            shareMediaCategory: "NONE"
          }
        },
        visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" }
      },
      { headers }
    );
    return;
  }

  // Step 1: Register image upload
  const registerRes = await axios.post(
    "https://api.linkedin.com/v2/assets?action=registerUpload",
    {
      registerUploadRequest: {
        recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
        owner: authorUrn,
        serviceRelationships: [
          {
            relationshipType: "OWNER",
            identifier: "urn:li:userGeneratedContent"
          }
        ]
      }
    },
    { headers }
  );

  const uploadUrl =
    registerRes.data.value.uploadMechanism[
      "com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"
    ].uploadUrl;

  const asset = registerRes.data.value.asset;

  // Step 2: Download image from URL and upload to LinkedIn
  const imageRes = await axios.get(mediaUrl, { responseType: "arraybuffer" });

  await axios.put(uploadUrl, imageRes.data, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "image/jpeg"
    }
  });

  // Step 3: Create the post with the uploaded image
  await axios.post(
    "https://api.linkedin.com/v2/ugcPosts",
    {
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: caption },
          shareMediaCategory: "IMAGE",
          media: [
            {
              status: "READY",
              description: { text: caption },
              media: asset,
              title: { text: "PostCraft AI" }
            }
          ]
        }
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" }
    },
    { headers }
  );

};
