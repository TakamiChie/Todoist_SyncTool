function main() {
  const p = PropertiesService.getScriptProperties().getProperties();
  const notion = new NotionClient(
    p["NOTION_API_KEY"],
    p["NOTION_DATABASE_ID_ENGAWA"]
  );

  const todoist = new TodoistClient(p["TODOIST_API_KEY"]);

  const records = notion.queryDatabase();

  records.forEach(record => {
    new EngawaCastProject(record, todoist).run();
  });
}
