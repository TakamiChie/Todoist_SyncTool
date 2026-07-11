class NotionClient {
  constructor(apiKey, databaseId) {
    this.apiKey = apiKey;
    this.databaseId = databaseId;
  }

  queryDatabase() {
    const url = `https://api.notion.com/v1/databases/${this.databaseId}/query`;

    const res = UrlFetchApp.fetch(url, {
      method: "post",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28"
      },
      payload: JSON.stringify({})
    });

    return JSON.parse(res.getContentText()).results;
  }
}
