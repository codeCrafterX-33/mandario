// Each answer gets its own key: answering on another tab cannot overwrite pending work.
export type VocabularyAnswer = { operationId: string; vocabularyId: string; correct: boolean };
type Queued = VocabularyAnswer & { at: number };
type Store = Pick<Storage,'getItem'|'setItem'|'key'|'length'|'removeItem'>;
export const isReviewId = (v:unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
export class VocabularyAnswerQueue {
  readonly prefix:string;
  private flushing:Promise<void> | null=null;
  constructor(readonly userId:string, private readonly storage:()=>Store) {
    this.prefix='mandario:vocab-answers:v1:'+JSON.stringify(userId)+':';
  }
  pending():Queued[] {
    const store=this.storage(), out:Queued[]=[];
    for (let i=0;i<store.length;i++) {
      const key=store.key(i);
      if (!key?.startsWith(this.prefix)) continue;
      const raw=store.getItem(key);
      if (!raw) continue;
      try {
        const v=JSON.parse(raw);
        if (v && isReviewId(v.operationId) && this.prefix+v.operationId===key &&
            typeof v.vocabularyId==='string' && typeof v.correct==='boolean' && Number.isFinite(v.at)) out.push(v);
      } catch { /* Ignore malformed unrelated browser entries. */ }
    }
    return out.sort((a,b)=>a.at-b.at || a.operationId.localeCompare(b.operationId));
  }
  enqueue(vocabularyId:string, correct:boolean) {
    const last=this.pending().at(-1);
    const event={operationId:crypto.randomUUID(),vocabularyId,correct,at:Math.max(Date.now(),(last?.at??0)+1)};
    // Fail before advancing the card if the browser cannot safely keep the answer.
    this.storage().setItem(this.prefix+event.operationId,JSON.stringify(event));
    return event;
  }
  flush(send:(a:VocabularyAnswer)=>Promise<{operationId:string;masteryLevel:number;nextReviewAt?:string|null}>, onAck?:(id:string,level:number,nextReviewAt?:string|null)=>void):Promise<void> {
    if (this.flushing) {
      // The previous drain may have seen an empty queue immediately before this enqueue.
      return this.flushing.then(() => this.pending().length ? this.flush(send,onAck) : undefined);
    }
    const drain=async()=>{
      for (;;) {
        const event=this.pending()[0];
        if (!event) return;
        const ack=await send(event);
        if (ack.operationId!==event.operationId || !Number.isInteger(ack.masteryLevel) || ack.masteryLevel<0 || ack.masteryLevel>5) throw Error('Answer not confirmed');
        this.storage().removeItem(this.prefix+event.operationId);
        onAck?.(event.vocabularyId,ack.masteryLevel,ack.nextReviewAt);
      }
    };
    this.flushing=drain().finally(()=>{this.flushing=null});
    return this.flushing;
  }
}
