import type { HskPaperQuestion } from '../lib/hsk-paper-manifest';
import {readFileSync,writeFileSync} from 'node:fs';
import {HSK56_PAPER_CODES} from '../lib/hsk56-paper-codes';
import {mapStoredQuestions,type StoredQuestion} from '../lib/exam-questions';
import {answerReviewSignature} from '../lib/answer-review-signature';
const file='content/hsk56-answer-review.json';const reviews=JSON.parse(readFileSync(file,'utf8'));
for(const code of HSK56_PAPER_CODES){
 const paper=JSON.parse(readFileSync(`content/exams/${code.toLowerCase()}/paper.json`,'utf8'));
 const stored:StoredQuestion[]=paper.questions.map((q:HskPaperQuestion)=>({...q,pinyin:null,englishTranslation:null,audioUrl:null,...Object.fromEntries('ABCDEF'.split('').map((l,i)=>[`option${l}`,q.options[i]??'']))}));
 for(const q of mapStoredQuestions(stored)){
  if(!reviews[q.databaseId])throw Error(`Missing review: ${q.databaseId}`);
  reviews[q.databaseId].signature=answerReviewSignature(q);
 }
}
writeFileSync(file,JSON.stringify(reviews,null,2)+'\n');
