class ChieRadiChatProject extends SyncBase {
  constructor(record, todoist) {
    super(record);
    this.todoist = todoist;
  }

  run() {
    if (this.hasTag("今週のAIまとめ")) {
      Logger.log("タグが「今週のAIまとめ」のためスキップします");
      return;
    }

    const broadcastDate = this.getBroadcastDate();

    if (!broadcastDate) {
      Logger.log("番組の日付がないためスキップします");
      return;
    }

    const dateText = this.formatDate(broadcastDate);
    const todayText = this.formatDate(new Date());

    Logger.log(`番組の日付: ${dateText} (${broadcastDate.toDateString()})`);
    if (dateText < todayText) {
      return;
    }

    const project = this.ensureProject(this.getWeeklyProjectName(broadcastDate));
    this.syncTasks(project.id, broadcastDate);
    this.storeDate(dateText);
  }

  ensureProject(name) {
    const projects = this.todoist.getProjects();
    const parent = projects.find(p => p.name === "ちえラジChat");
    if (!parent) throw new Error("親プロジェクト『ちえラジChat』が見つかりません");

    const existing = projects.find(p => p.name === name && p.parent_id === parent.id);
    if (existing) return existing;

    const colors = [
      30, 31, 32, 33, 34, 35,
      36, 37, 38, 39, 40, 41, 42,
      43, 44, 45, 47, 48
    ];
    const color = colors[Math.floor(Math.random() * colors.length)];

    return this.todoist.createProject(name, color, parent.id);
  }

  syncTasks(projectId, broadcastDate) {
    const sections = this.todoist.getSections(projectId);

    const sectionScript = sections.find(s => s.name === "原稿作成")
      || this.todoist.createSection(projectId, "原稿作成");

    const sectionRecording = sections.find(s => s.name === "収録")
      || this.todoist.createSection(projectId, "収録");

    const sectionText = sections.find(s => s.name === "テキスト")
      || this.todoist.createSection(projectId, "テキスト");

    const tasks = this.todoist.getTasks(projectId);
    const completedTasks = this.todoist.getCompletedTasks(projectId);
    const caption = this.getTaskCaption(broadcastDate);
    const friday = this.getWeekdayInSameWeek(broadcastDate, 5);
    const saturday = this.getWeekdayInSameWeek(broadcastDate, 6);

    const definitions = [
      {
        name: `${caption}原稿作成`,
        due: this.addDays(broadcastDate, -4),
        sectionId: sectionScript.id
      },
      {
        name: `${caption}収録`,
        due: this.addDays(broadcastDate, -3),
        sectionId: sectionRecording.id
      },
      {
        name: `${caption}テキスト版作成`,
        due: this.addDays(broadcastDate, -2),
        sectionId: sectionText.id
      },
      { name: "はてなブログの公開", due: friday, sectionId: sectionText.id },
      { name: "Substack版の公開", due: friday, sectionId: sectionText.id },
      { name: "AI音声まとめの作成", due: friday, sectionId: sectionText.id },
      { name: "noteブログの公開", due: saturday, sectionId: sectionText.id }
    ];

    this.applyTasks(projectId, tasks, completedTasks, definitions);
  }

  applyTasks(projectId, existingTasks, completedTasks, definitions) {
    definitions.forEach(def => {
      const completed = existingTasks.find(t => this.isSameTask(t, def.name) && this.isCompletedTask(t))
        || completedTasks.find(t => this.isSameTask(t, def.name));
      if (completed) {
        Logger.log(`完了済みタスク「${def.name}」が存在するためスキップします`);
        return;
      }

      const existing = existingTasks.find(t => this.isSameTask(t, def.name));
      const dueDate = this.formatDate(def.due);
      const createPayload = { due_date: dueDate };

      if (def.sectionId) {
        createPayload.section_id = def.sectionId;
      }

      if (existing) {
        if (!existing.completed) {
          Logger.log(`タスク「${def.name}」を更新しました(〆切日${dueDate})`);
          this.todoist.updateTask(existing.id, { due_date: dueDate });
        }
      } else {
        Logger.log(`タスク「${def.name}」を作成しました(〆切日${dueDate})`);
        this.todoist.createTask(Object.assign({
          project_id: projectId,
          content: def.name
        }, createPayload));
      }
    });
  }

  isSameTask(task, name) {
    return this.getTaskContent(task) === name;
  }

  getTaskContent(task) {
    return task.content || task.task_content || task.name;
  }

  isCompletedTask(task) {
    return task.completed || task.is_completed || task.checked;
  }

  getBroadcastDate() {
    const candidates = ["日付", "配信日", "放送日"];

    for (const name of candidates) {
      const date = this.getDate(name);
      if (date) return date;
    }

    const props = this.record.properties || {};
    const names = Object.keys(props);

    for (const name of names) {
      const prop = props[name];
      if (prop && prop.type === "date" && prop.date && prop.date.start) {
        return new Date(prop.date.start);
      }
    }

    return null;
  }

  getTaskCaption(broadcastDate) {
    if (this.hasGamePodcastTag()) {
      return "ゲームの話しかしないポッドキャスト";
    }

    const weekdays = ["日曜日", "月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日"];
    return weekdays[broadcastDate.getDay()];
  }

  hasGamePodcastTag() {
    return this.hasTag("高見知英のゲームの話しかしないポッドキャスト");
  }

  hasTag(name) {
    const tag = this.getProp("タグ");

    if (!tag) return false;
    if (tag.select) return tag.select.name === name;
    if (tag.multi_select) return tag.multi_select.some(t => t.name === name);
    if (tag.rich_text) return tag.rich_text.some(t => t.plain_text === name);
    if (tag.title) return tag.title.some(t => t.plain_text === name);

    return false;
  }

  getWeeklyProjectName(date) {
    const month = date.getMonth() + 1;
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const week = Math.floor((date.getDate() + firstDay.getDay() - 1) / 7) + 1;

    return `${month}月${week}週`;
  }

  getWeekdayInSameWeek(date, weekday) {
    const d = new Date(date);
    d.setDate(d.getDate() - d.getDay() + weekday);
    return d;
  }

  getStoredDate() {
    const props = PropertiesService.getScriptProperties();
    return props.getProperty(`chieradi_chat_${this.record.id}_broadcastDate`);
  }

  storeDate(dateText) {
    const props = PropertiesService.getScriptProperties();
    props.setProperty(`chieradi_chat_${this.record.id}_broadcastDate`, dateText || "");
  }

  dateChanged(dateText) {
    return this.getStoredDate() !== (dateText || "");
  }

  canExecuteNow() {
    const now = new Date();
    const hour = now.getHours();
    return hour === 7;   // 7時のみ true
  }
}
