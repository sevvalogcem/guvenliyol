const fs = require('fs');
const Papa = require('papaparse');

const content = fs.readFileSync('data.csv', 'utf8');
Papa.parse(content, {
  header: true,
  skipEmptyLines: true,
  complete: function(results) {
    const data = results.data;
    const tando = data.find(r => r["Mekan Adı"] && r["Mekan Adı"].includes("Tandoğan"));
    const pasa = data.find(r => r["Mekan Adı"] && r["Mekan Adı"].includes("Paşa Kokoreç"));
    
    function fixCoord(val) {
      if (!val) return undefined;
      const cleaned = String(val).replace(/\s/g, "").split(",")[0];
      const num = parseFloat(cleaned);
      if (isNaN(num)) return undefined;
      if (Math.abs(num) > 180) return num / 10;
      return num;
    }
    
    console.log("Tandoğan raw:", tando["Enlem"], tando["Boylam"]);
    console.log("Tandoğan fixed:", fixCoord(tando["Enlem"]), fixCoord(tando["Boylam"]));
    
    console.log("Paşa raw:", pasa["Enlem"], pasa["Boylam"]);
    console.log("Paşa fixed:", fixCoord(pasa["Enlem"]), fixCoord(pasa["Boylam"]));
  }
});
