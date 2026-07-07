class SyncBase {
  constructor(record) {
    this.record = record;
  }

  getProp(name) {
    return this.record.properties[name];
  }

  getDate(name) {
    const prop = this.getProp(name);
    if (!prop || !prop.date || !prop.date.start) return null;
    return new Date(prop.date.start);
  }

  addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
  }

  formatDate(date) {
    if (!date) return null;
    return Utilities.formatDate(date, "Asia/Tokyo", "yyyy-MM-dd");
  }

  canExecuteNow() {
    return true;
  }
}
