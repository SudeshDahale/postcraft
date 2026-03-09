const axios = require("axios");
require("dotenv").config();

/* ================================
   TWITTER PUBLISH
   Fix: uploads image via media/upload then attaches media_id to tweet
   Note: Image upload requires OAuth 1.0a — uses separate credentials
================================ */

exports.publish = async (mediaUrl, caption) => {

  // If no media URL, post text-only tweet
  if (!mediaUrl || mediaUrl.includes(".mp4")) {
    await axios.post(
      "https://api.twitter.com/2/tweets",
      { text: caption },
      {
        headers: {
          Authorization: `Bearer ${process.env.TWITTER_BEARER_TOKEN}`,
          "Content-Type": "application/json"
        }
      }
    );
    return;
  }

  // To attach images, Twitter requires OAuth 1.0a for media upload.
  // This requires: API Key, API Secret, Access Token, Access Token Secret.
  // We use the oauth-1.0a library for signing.

  const OAuth = require("oauth-1.0a");
  const crypto = require("crypto");
  const FormData = require("form-data");

  const oauth = OAuth({
    consumer: {
      key: process.env.TWITTER_API_KEY,
      secret: process.env.TWITTER_API_SECRET
    },
    signature_method: "HMAC-SHA1",
    hash_function(base_string, key) {
      return crypto.createHmac("sha1", key).update(base_string).digest("base64");
    }
  });

  const token = {
    key: process.env.TWITTER_ACCESS_TOKEN,
    secret: process.env.TWITTER_ACCESS_SECRET
  };

  // Step 1: Download image
  const imageRes = await axios.get(mediaUrl, { responseType: "arraybuffer" });
  const imageBuffer = Buffer.from(imageRes.data);

  // Step 2: Upload image to Twitter v1.1 media endpoint
  const uploadEndpoint = "https://upload.twitter.com/1.1/media/upload.json";

  const form = new FormData();
  form.append("media", imageBuffer, { filename: "image.jpg", contentType: "image/jpeg" });

  const authHeader = oauth.toHeader(
    oauth.authorize({ url: uploadEndpoint, method: "POST" }, token)
  );

  const uploadRes = await axios.post(uploadEndpoint, form, {
    headers: {
      ...authHeader,
      ...form.getHeaders()
    }
  });

  const mediaId = uploadRes.data.media_id_string;

  // Step 3: Post tweet with media attached
  await axios.post(
    "https://api.twitter.com/2/tweets",
    {
      text: caption,
      media: { media_ids: [mediaId] }
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.TWITTER_BEARER_TOKEN}`,
        "Content-Type": "application/json"
      }
    }
  );

};
