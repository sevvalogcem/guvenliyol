const fs = require('fs');
const Papa = require('papaparse');

const content = fs.readFileSync('data.csv', 'utf8');
Papa.parse(content, {
  header: true,
  skipEmptyLines: true,
  complete: function(results) {
    const data = results.data;
    data.forEach(r => {
      if (r.gorsel_url && r.gorsel_url.includes("lh3.googleusercontent")) {
        console.log("lh3:", r["Mekan Adı"]);
      }
    });
  }
});
