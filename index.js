const express = require('express');
const fetch = require('node-fetch');
const app = express();

const PORT = process.env.PORT || 3000;
const NOTION_API_KEY = process.env.NOTION_API_KEY;

// Transparent 1x1 GIF pixel
const PIXEL = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

async function updateNotionOpens(leadId, company) {
  try {
    // Get current Opens count
    const pageResponse = await fetch(`https://api.notion.com/v1/pages/${leadId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${NOTION_API_KEY}`,
        'Notion-Version': '2022-06-28'
      }
    });
    
    if (!pageResponse.ok) {
      throw new Error('Failed to fetch page');
    }
    
    const page = await pageResponse.json();
    const currentCount = page.properties['Opens']?.number || 0;
    
    // Increment Opens count
    await fetch(`https://api.notion.com/v1/pages/${leadId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${NOTION_API_KEY}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        properties: {
          'Opens': { number: currentCount + 1 }
        }
      })
    });
    
    console.log(`  ✅ Updated Notion: ${company} - Opens: ${currentCount + 1}`);
  } catch (err) {
    console.error('  ❌ Notion update error:', err.message);
  }
}

app.get('/track', async (req, res) => {
  const leadId = req.query.lead || 'unknown';
  const company = req.query.company || 'unknown';
  const timestamp = new Date().toISOString();
  
  console.log(`📧 Email opened - Lead: ${leadId} | Company: ${company} | ${timestamp}`);
  
  // Update Notion Opens count
  if (leadId !== 'unknown' && NOTION_API_KEY) {
    updateNotionOpens(leadId, company).catch(err => {
      console.error('Background Notion update failed:', err.message);
    });
  }
  
  // Return tracking pixel immediately (don't wait for Notion)
  res.writeHead(200, {
    'Content-Type': 'image/gif',
    'Content-Length': PIXEL.length,
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  });
  res.end(PIXEL);
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Tracker running' });
});

app.listen(PORT, () => {
  console.log(`🚀 Tracker server running on port ${PORT}`);
  console.log(`📍 Tracking endpoint: http://localhost:${PORT}/track?lead=ID&company=NAME`);
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Tracker running' });
});

app.listen(PORT, async () => {
  console.log(`🚀 Tracker server running on port ${PORT}`);
  await initGoogleSheets();
});
