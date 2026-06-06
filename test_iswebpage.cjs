const url1 = "https://tr.wikipedia.org/wiki/Special:FilePath/Logo_of_Ministry_of_Health_%28Turkey%29.png";
const url2 = "https://upload.wikimedia.org/wikipedia/commons/0/03/WSTM-CornFedChicks0026.JPG";

function checkWebPage(imageUrl) {
  const isWebPage =
    imageUrl &&
    !imageUrl.match(/\.(jpg|jpeg|png|gif|webp|svg|avif)(\?|$)/i) &&
    !imageUrl.includes("encrypted-tbn0.gstatic.com") &&
    !imageUrl.includes("lh3.googleusercontent.com") &&
    !imageUrl.includes("googleusercontent.com") &&
    !imageUrl.includes("drive.google.com") &&
    !imageUrl.includes("ibb.gov.tr") &&
    !imageUrl.includes("wikipedia.org/wiki/Special:FilePath");
  return isWebPage;
}

console.log("url1 isWebPage:", checkWebPage(url1));
console.log("url2 isWebPage:", checkWebPage(url2));

