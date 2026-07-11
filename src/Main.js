function main() {
  const p = PropertiesService.getScriptProperties().getProperties();
  const notionEngawa = new NotionClient(
    p["NOTION_API_KEY"],
    p["NOTION_DATABASE_ID_ENGAWA"]
  );

  const todoist = new TodoistClient(p["TODOIST_API_KEY"]);

  const engawa = new EngawaCastProject(null, todoist);
  if (engawa.canExecuteNow()) {
    const records = notionEngawa.queryDatabase();

    records.forEach(record => {
      new EngawaCastProject(record, todoist).run();
    });
  } else {
    Logger.log("EngawaCastProject は実行条件外のためスキップします");
  }

  if (p["NOTION_DATABASE_ID_CHIERADI_CHAT"]) {
    const chieRadiChat = new ChieRadiChatProject(null, todoist);
    if (chieRadiChat.canExecuteNow()) {
      const notionChieRadiChat = new NotionClient(
        p["NOTION_API_KEY"],
        p["NOTION_DATABASE_ID_CHIERADI_CHAT"]
      );

      notionChieRadiChat.queryDatabase().forEach(record => {
        new ChieRadiChatProject(record, todoist).run();
      });
    } else {
      Logger.log("ChieRadiChatProject は実行条件外のためスキップします");
    }
  } else {
    Logger.log("NOTION_DATABASE_ID_CHIERADI_CHAT が未設定のためスキップします");
  }
}
