/** Ordered, retryable writes for the idempotent course progress endpoint. */
export class CourseSaveQueue {
  private pending: unknown[] = [];
  private running = false;
  constructor(
    private send: (payload: unknown) => Promise<void>,
    private status: (state: 'saving' | 'saved' | 'error') => void,
  ) {}
  enqueue(payload: unknown) {
    this.pending.push(payload);
    void this.retry();
  }
  async retry() {
    if (this.running || !this.pending.length) return;
    this.running = true;
    this.status('saving');
    try {
      while (this.pending.length) {
        await this.send(this.pending[0]);
        this.pending.shift();
      }
      this.status('saved');
    } catch {
      this.status('error');
    } finally {
      this.running = false;
    }
  }
}
