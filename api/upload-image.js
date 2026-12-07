export default async function handler(req, res) {
  // Allow CORS
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { imageData, fileName, playerName, teamName } = req.body;
    
    // Validate required fields
    if (!imageData) {
      return res.status(400).json({ error: 'Missing image data' });
    }
    if (!fileName) {
      return res.status(400).json({ error: 'Missing file name' });
    }
    if (!playerName) {
      return res.status(400).json({ error: 'Missing player name' });
    }
    if (!teamName) {
      return res.status(400).json({ error: 'Missing team name' });
    }

    // Get GitHub config from environment variables
    const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
    const GITHUB_USERNAME = process.env.GITHUB_USERNAME || 'bajmathfoundation-dot';
    const GITHUB_REPO = process.env.GITHUB_REPO || 'player-images';
    const GITHUB_BRANCH = process.env.GITHUB_BRANCH || 'main';
    
    // Check if token exists
    if (!GITHUB_TOKEN) {
      console.error('GITHUB_TOKEN is not set in environment variables');
      return res.status(500).json({ 
        error: 'Server configuration error: GitHub token not set. Please add GITHUB_TOKEN to Vercel environment variables.'
      });
    }
    
    // Log what we're uploading (for debugging)
    console.log('Uploading image for player:', playerName);
    console.log('Team:', teamName);
    console.log('Username:', GITHUB_USERNAME);
    console.log('Repo:', GITHUB_REPO);
    
    // Generate unique filename
    const timestamp = Date.now();
    const sanitizedName = playerName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
    const sanitizedTeam = teamName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
    const fileExtension = fileName.split('.').pop() || 'jpg';
    const finalFileName = `${sanitizedTeam}_${sanitizedName}_${timestamp}.${fileExtension}`;
    
    // Upload to GitHub
    const url = `https://api.github.com/repos/${GITHUB_USERNAME}/${GITHUB_REPO}/contents/${finalFileName}`;
    
    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Authorization': `token ${GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
        'Accept': 'application/vnd.github.v3+json'
      },
      body: JSON.stringify({
        message: `Upload player image: ${playerName} (${teamName})`,
        content: imageData,
        branch: GITHUB_BRANCH
      })
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      console.error('GitHub API error:', errorData);
      
      if (response.status === 401) {
        return res.status(401).json({ 
          error: 'GitHub authentication failed. Please check your token.'
        });
      }
      if (response.status === 404) {
        return res.status(404).json({ 
          error: 'GitHub repository not found. Check your username and repo name.'
        });
      }
      
      return res.status(response.status).json({ 
        error: errorData.message || 'Upload failed'
      });
    }
    
    // Get the raw image URL
    const imageUrl = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_REPO}/${GITHUB_BRANCH}/${finalFileName}`;
    
    return res.status(200).json({
      success: true,
      imageUrl: imageUrl,
      fileName: finalFileName
    });
    
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json({ 
      error: 'Image upload failed: ' + error.message 
    });
  }
}
