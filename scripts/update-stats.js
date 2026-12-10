
const https = require('https');
const fs = require('fs');

const USERNAME = process.env.USERNAME || 'ARpatel-ARP';
const TOKEN = process.env.GH_TOKEN;

// GitHub REST API fetch
function ghFetch(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.github.com',
      path,
      headers: {
        'User-Agent': 'readme-updater',
        'Authorization': `Bearer ${TOKEN}`,
        'Accept': 'application/vnd.github+json'
      }
    };

    https.get(options, res => {
      let data = '';

      res.on('data', chunk => data += chunk);

      res.on('end', () => {
        try {
          const result = JSON.parse(data);

          if (res.statusCode >= 400) {
            reject(new Error(result.message || `HTTP ${res.statusCode}`));
            return;
          }

          resolve(result);
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

async function main() {
  console.log(`Fetching stats for ${USERNAME}...`);

  const [user, repos] = await Promise.all([
    ghFetch(`/users/${USERNAME}`),
    ghFetch(`/users/${USERNAME}/repos?per_page=100&sort=updated`)
  ]);

  // Calculate repository statistics
  const stars = repos.reduce((s, r) => s + r.stargazers_count, 0);
  const forks = repos.reduce((s, r) => s + r.forks_count, 0);

  // Calculate top programming languages
  const langMap = {};

  repos.slice(0, 40).forEach(r => {
    if (r.language) {
      langMap[r.language] = (langMap[r.language] || 0) + 1;
    }
  });

  const totalL = Object.values(langMap).reduce((a, b) => a + b, 0) || 1;

  const topLangs = Object.entries(langMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const updatedAt = new Date().toUTCString();

  // Generate README stats
  const statsBlock = `
| Metric | Value |
|--------|-------|
| 📦 Public Repos | **${user.public_repos}** |
| 👥 Followers | **${user.followers}** |
| ⭐ Total Stars | **${stars}** |
| 🍴 Total Forks | **${forks}** |

### 🗂️ Top Languages

${topLangs.map(([lang, count]) => {
  const pct = Math.round(count / totalL * 100);
  const filled = Math.round(pct / 5);
  const bar = '█'.repeat(filled) + '░'.repeat(20 - filled);

  return `\`${lang.padEnd(14)}\` ${bar} ${pct}%`;
}).join('\n')}

> ⏱️ *Auto-updated: ${updatedAt}*
`.trim();

  // Update README
  let readme = fs.readFileSync('README.md', 'utf8');

  const START = '<!-- LIVE-STATS:START -->';
  const END = '<!-- LIVE-STATS:END -->';

  if (readme.includes(START) && readme.includes(END)) {
    const before = readme.slice(0, readme.indexOf(START) + START.length);
    const after = readme.slice(readme.indexOf(END));

    readme = `${before}\n${statsBlock}\n${after}`;
  } else {
    readme += `\n\n## 📊 GitHub Stats\n\n${START}\n${statsBlock}\n${END}\n`;
  }

  fs.writeFileSync('README.md', readme);

  console.log('✅ README updated successfully!');
  console.log(`⭐ Stars: ${stars} | 🍴 Forks: ${forks}`);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
```
