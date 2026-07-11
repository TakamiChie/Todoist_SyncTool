class EngawaCastProject extends SyncBase {
  constructor(record, todoist) {
    super(record);
    this.todoist = todoist;
  }

  run() {
    const status = this.getProp("ステータス").status?.name;
    if (status === "完了") return;

    const recordingDate = this.formatDate(this.getDate("収録日"));
    const publishDeadline = this.formatDate(this.getDate("編集・公開〆切"));
    const publishDate = this.formatDate(this.getDate("配信日"));

    const no = this.getProp("No").number;
    const name = this.getProp("名前").title[0]?.plain_text || "名称未設定";
    const projectName = `#${String(no).padStart(2, "0")} ${name}`;
    Logger.log(projectName);
    // ★ 変更がなければ Todoist の処理を完全スキップ
    if (!this.datesChanged(recordingDate, publishDeadline, publishDate)) {
      this.storeDates(recordingDate, publishDeadline, publishDate);
      Logger.log("日付に変更がないためスキップします");
      return;  // API 呼び出しゼロ
    }

    // ★ 変更があった場合のみ Todoist に反映

    const project = this.ensureProject(projectName);
    this.syncTasks(project.id);

    // ★ 最後に今回の値を保存
    this.storeDates(recordingDate, publishDeadline, publishDate);
  }


  ensureProject(name) {
    const projects = this.todoist.getProjects();
    const parent = projects.find(p => p.name === "まちのえんがわキャスト");
    if (!parent) throw new Error("親プロジェクト『まちのえんがわキャスト』が見つかりません");

    const existing = projects.find(p => p.name === name);

    if (existing) return existing;

    const colors = [
      30, 31, 32, 33, 34, 35,
      36, 37, 38, 39, 40, 41, 42,
      43, 44, 45, 47, 48
    ];

    const color = colors[Math.floor(Math.random() * colors.length)];

    return this.todoist.createProject(name, color, parent.id);
  }

  syncTasks(projectId) {
    const sections = this.todoist.getSections(projectId);

    const sectionRecording = sections.find(s => s.name === "収録前後作業")
      || this.todoist.createSection(projectId, "収録前後作業");

    const sectionPublish = sections.find(s => s.name === "公開前後作業")
      || this.todoist.createSection(projectId, "公開前後作業");

    const tasks = this.todoist.getTasks(projectId);

    const recordingDate = this.getDate("収録日");
    const publishDeadline = this.getDate("編集・公開〆切");
    const publishDate = this.getDate("配信日");
    const today = new Date();

    const definitionsRecording = [
      { name: "事前調査", due: recordingDate ? this.addDays(recordingDate, -10) : this.addDays(today, 7) },
      { name: "トークノート作成", due: recordingDate ? this.addDays(recordingDate, -10) : this.addDays(today, 7) },
      { name: "収録", due: recordingDate ? recordingDate : this.addDays(today, 7) },
      { name: "アフターフォローメール", due: recordingDate ? this.addDays(recordingDate, 1) : null }
    ];

    const definitionsPublish = [
      { name: "画像催促", due: publishDeadline ? this.addDays(publishDeadline, -7) : null },
      { name: "編集", due: publishDeadline ? this.addDays(publishDeadline, -2) : null },
      { name: "まとめ", due: publishDeadline ? this.addDays(publishDeadline, -1) : null },
      { name: "LISTEN公開準備", due: publishDeadline ? publishDeadline : null },
      { name: "YouTube・stand.fm公開準備", due: publishDate ? this.addDays(publishDate, -2) : null },
      { name: "Substack記事作成", due: publishDate ? this.addDays(publishDate, -1) : null },
      { name: "はてなブログ記事作成", due: publishDate ? this.addDays(publishDate, -1) : null },
      { name: "ゲスト公開通知", due: publishDate ? this.addDays(publishDate, 1) : null }
    ];

    // 収録前後作業
    this.applyTasks(projectId, sectionRecording.id, tasks, definitionsRecording);

    // 公開前後作業
    this.applyTasks(projectId, sectionPublish.id, tasks, definitionsPublish);
  }

  applyTasks(projectId, sectionId, existingTasks, definitions) {
    definitions.forEach(def => {
      const existing = existingTasks.find(t => t.content === def.name);
      const dueDate = this.formatDate(def.due);

      if (existing) {
        if (!existing.completed) {
          Logger.log(`タスク「${def.name}」を更新しました(〆切日${dueDate})`)
          this.todoist.updateTask(existing.id, { due_date: dueDate });
        }
      } else {
        Logger.log(`タスク「${def.name}」を作成しました(〆切日${dueDate})`)
        this.todoist.createTask({
          project_id: projectId,
          section_id: sectionId,
          content: def.name,
          due_date: dueDate
        });
      }
    });
  }

  getStoredDates() {
    const props = PropertiesService.getScriptProperties();
    const id = this.record.id;
    const stored = props.getProperty(`engawa_${id}_dates`);

    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        Logger.log(`保存済み日付JSONの解析に失敗しました: ${e}`);
      }
    }

    return {
      recording: props.getProperty(`engawa_${id}_recording`),
      publishDeadline: props.getProperty(`engawa_${id}_publishDeadline`),
      publishDate: props.getProperty(`engawa_${id}_publishDate`)
    };
  }

  storeDates(recording, publishDeadline, publishDate) {
    const props = PropertiesService.getScriptProperties();
    const id = this.record.id;
    const dates = {
      recording: recording || "",
      publishDeadline: publishDeadline || "",
      publishDate: publishDate || ""
    };

    props.setProperty(`engawa_${id}_dates`, JSON.stringify(dates));
    props.deleteProperty(`engawa_${id}_recording`);
    props.deleteProperty(`engawa_${id}_publishDeadline`);
    props.deleteProperty(`engawa_${id}_publishDate`);
  }

  datesChanged(recording, publishDeadline, publishDate) {
    const stored = this.getStoredDates();

    return (
      stored.recording !== (recording || "") ||
      stored.publishDeadline !== (publishDeadline || "") ||
      stored.publishDate !== (publishDate || "")
    );
  }

  canExecuteNow() {
    const now = new Date();
    const hour = now.getHours();
    return hour % 2 === 0;   // 偶数時刻のみ true
  }
}
