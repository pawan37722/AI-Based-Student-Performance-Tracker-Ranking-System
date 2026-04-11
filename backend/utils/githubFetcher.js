// backend/utils/githubFetcher.js
const config = require('../config/config');

console.log('🐙 GitHub fetcher initialized. Token present:', !!config.github.token);

const GITHUB_HEADERS = {
  'Accept': 'application/vnd.github.v3+json',
  'User-Agent': 'StudentRankingSystem/1.0',
  ...(config.github.token ? { 'Authorization': `token ${config.github.token}` } : {}),
};

/**
 * Fetch GitHub user profile data
 */
async function fetchGithubUser(username) {
  if (!username) return null;

  try {
    console.log(`  🔍 Fetching GitHub: ${username}`);
    const fetch = require('node-fetch');

    const response = await fetch(`${config.github.apiBase}/users/${username}`, {
      headers: GITHUB_HEADERS,
    });

    if (!response.ok) {
      console.warn(`  ⚠️  GitHub user ${username} not found (${response.status})`);
      return null;
    }

    const data = await response.json();

    // Fetch contribution count via events (limited but no scraping needed)
    let contributions = 0;
    let totalStars = 0;

    try {
      const reposResp = await fetch(`${config.github.apiBase}/users/${username}/repos?per_page=100`, {
        headers: GITHUB_HEADERS,
      });
      if (reposResp.ok) {
        const repos = await reposResp.json();
        totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
        contributions = repos.reduce((sum, r) => sum + (r.forks_count || 0) * 2 + (r.open_issues_count || 0), 0);
      }
    } catch (e) {
      console.warn(`  ⚠️  Could not fetch repos for ${username}`);
    }

    return {
      username: data.login,
      public_repos: data.public_repos || 0,
      followers: data.followers || 0,
      following: data.following || 0,
      contributions,
      total_stars: totalStars,
      profile_url: data.html_url,
    };
  } catch (err) {
    console.error(`  ❌ GitHub fetch error for ${username}:`, err.message);
    return null;
  }
}

/**
 * Batch-fetch GitHub data for multiple students
 * Respects rate limits with small delays
 */
async function fetchGithubBatch(students) {
  console.log(`\n🐙 Fetching GitHub data for ${students.length} students...`);
  const results = {};
  let fetched = 0;
  let skipped = 0;

  for (const student of students) {
    const username = student.github_username || extractUsername(student.github_profile);
    if (!username) { skipped++; continue; }

    const data = await fetchGithubUser(username);
    if (data) {
      results[student.roll_number] = data;
      fetched++;
    } else {
      skipped++;
    }

    // Small delay to avoid rate limiting
    await sleep(150);
  }

  console.log(`✅ GitHub fetch complete: ${fetched} fetched, ${skipped} skipped`);
  return results;
}

function extractUsername(url) {
  if (!url) return null;
  const match = url.match(/github\.com\/([a-zA-Z0-9-]+)/i);
  return match ? match[1] : null;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { fetchGithubUser, fetchGithubBatch };
