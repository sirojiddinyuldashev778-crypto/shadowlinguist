const https = require('https');

https.get('https://www.youtube.com/results?search_query=New+Headway+Upper+Intermediate+video', res => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    const regex = /"videoId":"([a-zA-Z0-9_-]{11})"/g;
    const matches = [...data.matchAll(regex)];
    const ids = [...new Set(matches.map(m => m[1]))];
    console.log(ids.slice(0, 10));
  });
});
