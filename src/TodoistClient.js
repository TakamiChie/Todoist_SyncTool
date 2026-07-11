class TodoistClient {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.base = "https://api.todoist.com/api/v1";  // ← 修正ポイント
  }

  request(method, endpoint, payload) {
    const options = {
      method,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json"
      },
      muteHttpExceptions: true
    };

    if (payload) {
      options.payload = JSON.stringify(payload);
    }
    const url = `${this.base}${endpoint}`;
    Logger.log(url);
    const res = UrlFetchApp.fetch(url, options);
    const code = res.getResponseCode();

    if (code >= 300) {
      throw new Error(
        `Todoist API Error ${code}: ${res.getContentText()}`
      );
    }

    return JSON.parse(res.getContentText());
  }

  // プロジェクト一覧
  getProjects() {
    const res = this.request("get", "/projects");
    return res.results || [];
  }

  // プロジェクト作成
  createProject(name, color, parentId) {
    return this.request("post", "/projects", {
      name,
      color,
      parent_id: parentId
    });
  }


  // プロジェクト更新
  updateProject(id, payload) {
    return this.request("post", `/projects/${id}`, payload);
  }

  // タスク一覧
  getTasks(projectId) {
    const res = this.request("get", `/tasks?project_id=${projectId}`);
    return res.results || [];
  }

  // 完了済みタスク一覧
  getCompletedTasks(projectId) {
    const until = new Date();
    const since = new Date(until);
    since.setMonth(since.getMonth() - 3);

    const tasks = [];
    let cursor = null;

    do {
      const params = [
        `project_id=${encodeURIComponent(projectId)}`,
        `since=${encodeURIComponent(since.toISOString())}`,
        `until=${encodeURIComponent(until.toISOString())}`
      ];

      if (cursor) {
        params.push(`cursor=${encodeURIComponent(cursor)}`);
      }

      const res = this.request("get", `/tasks/completed/by_completion_date?${params.join("&")}`);
      tasks.push(...(res.results || res.items || []));
      cursor = res.next_cursor || null;
    } while (cursor);

    return tasks;
  }

  // タスク作成
  createTask(payload) {
    return this.request("post", "/tasks", payload);
  }

  // タスク更新
  updateTask(id, payload) {
    return this.request("post", `/tasks/${id}`, payload);
  }

  // セクション一覧
  getSections(projectId) {
    const res = this.request("get", `/sections?project_id=${projectId}`);
    return res.results || [];
  }

  // セクション作成
  createSection(projectId, name) {
    return this.request("post", "/sections", {
      project_id: projectId,
      name
    });
  }

}
