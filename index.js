const express = require('express');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 10000;
const NOTION_API_KEY = process.env.NOTION_API_KEY;

// Tracking pixel (1x1 transparent GIF)
const PIXEL = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

// Cooldown tracking - only count once per 5 minutes
const recentOpens = new Map();
const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

async function updateNotionOpens(leadId, company) {
  if (!NOTION_API_KEY) {
    console.log('  ⚠ No Notion API key configured');
    return;
  }
  
  try {
    const pageResponse = await fetch(`https://api.notion.com/v1/pages/${leadId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${NOTION_API_KEY}`,
        'Notion-Version': '2022-06-28'
      }
    });
    
    if (!pageResponse.ok) {
      console.log('  ❌ Failed to fetch page');
      return;
    }
    
    const page = await pageResponse.json();
    const currentCount = page.properties['Opens']?.number || 0;
    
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
    
    console.log(`  ✅ ${company} - Opens: ${currentCount + 1}`);
  } catch (err) {
    console.log(`  ❌ Error: ${err.message}`);
  }
}

app.get('/track', (req, res) => {
  const leadId = req.query.lead || 'unknown';
  const company = req.query.company || 'unknown';
  
  // Check cooldown
  const now = Date.now();
  const lastOpen = recentOpens.get(leadId);
  
  if (lastOpen && (now - lastOpen) < COOLDOWN_MS) {
    console.log(`⏭️  ${company} - skipped (cooldown)`);
  } else {
    console.log(`📧 ${company} opened email`);
    recentOpens.set(leadId, now);
    
    // Update Notion in background (don't wait)
    if (leadId !== 'unknown') {
      updateNotionOpens(leadId, company);
    }
  }
  
  // Clean old entries every 100 requests
  if (recentOpens.size > 100) {
    for (const [id, time] of recentOpens.entries()) {
      if (now - time > COOLDOWN_MS) {
        recentOpens.delete(id);
      }
    }
  }
  
  // Return pixel immediately
  res.set({
    'Content-Type': 'image/gif',
    'Content-Length': PIXEL.length,
    'Cache-Control': 'no-cache, no-store, must-revalidate'
  });
  res.send(PIXEL);
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`✅ Tracker running on port ${PORT}`);
}).on('error', (err) => {
  console.error(`❌ Server error: ${err.message}`);
  process.exit(1);
});
