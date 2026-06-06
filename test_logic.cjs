const fs = require('fs');
const Papa = require('papaparse');

const content = fs.readFileSync('data_new.csv', 'utf8');
const results = Papa.parse(content, { header: true, skipEmptyLines: true });

results.data.forEach((row, index) => {
  const name = row["Mekan Adı"];
  let rawImageUrl = row["gorsel_url"] || row["Gorsel_URL"] || row["Görsel URL"] || row["Görsel"] || row["Fotoğraf"] || row["Resim"] || row["Image"] || "";
  let imageUrl = String(rawImageUrl).trim();

  if (imageUrl.includes("wikipedia.org/wiki/Dosya:")) {
    imageUrl = imageUrl.replace("/wiki/Dosya:", "/wiki/Special:FilePath/");
  } else if (imageUrl.includes("wikipedia.org/wiki/File:")) {
    imageUrl = imageUrl.replace("/wiki/File:", "/wiki/Special:FilePath/");
  }

  const isWebPage =
    imageUrl &&
    !imageUrl.match(/\.(jpg|jpeg|png|gif|webp|svg|avif)(\?|$)/i) &&
    !imageUrl.includes("encrypted-tbn0.gstatic.com") &&
    !imageUrl.includes("lh3.googleusercontent.com") &&
    !imageUrl.includes("googleusercontent.com") &&
    !imageUrl.includes("drive.google.com") &&
    !imageUrl.includes("ibb.gov.tr") &&
    !imageUrl.includes("wikipedia.org/wiki/Special:FilePath");

  if (isWebPage) imageUrl = "";

  if (imageUrl && !imageUrl.includes("googleusercontent.com") && !imageUrl.includes("gstatic.com") && !imageUrl.includes("wikipedia.org")) {
    imageUrl += imageUrl.includes("?") ? `&_cb=123` : `?_cb=123`;
  }

  if (name && (name.includes("Tandoğan") || name.includes("Hastanesi"))) {
    console.log(`[DEBUG] ${name}`);
    console.log(`Raw:   ${rawImageUrl}`);
    console.log(`Final: ${imageUrl}`);
    console.log(`isWebPage: ${isWebPage}`);
    console.log("---");
  }
});
