import YahooFinance from "yahoo-finance2";

const yahooFinance = new YahooFinance();
console.log("Instance created.");

yahooFinance.search("TSLA", { newsCount: 5 })
  .then(res => {
    console.log("Search Success!");
    console.log("News count:", res.news?.length);
    console.log("First news title:", res.news?.[0]?.title);
  })
  .catch(err => {
    console.error("Search Error:", err);
  });
