import type { CourseTrackId } from './chinese-course-types';
import type { Prisma } from '@/generated/prisma/client';
export type VocabularyDeckScope={track?:CourseTrackId;lesson?:number;level?:number;due?:boolean;saved?:boolean};
export function vocabularyDeckHref(scope:VocabularyDeckScope) {
  const p=new URLSearchParams();
  if(scope.track)p.set('track',scope.track);
  else if(scope.level)p.set('level',String(scope.level));
  if(scope.lesson)p.set('lesson',String(scope.lesson));
  if(scope.due)p.set('due','1');
  if(scope.saved)p.set('saved','1');
  return p.size ? '/vocabulary?'+p : '/vocabulary';
}
export function vocabularyDeckWhere(scope:VocabularyDeckScope,userId:string|null,now:Date,savedWords?:string[]):Prisma.VocabularyItemWhereInput {
  if((scope.saved||scope.due)&&!userId)return {id:{in:[]}};
  return {
    archivedAt:null,
    ...(scope.track?{trackId:scope.track}:scope.level?{hskLevel:scope.level}:{}),
    ...(scope.lesson?{lessonNumber:scope.lesson}:{}),
    ...(scope.due?{progress:{some:{userId:userId!,nextReviewAt:{lte:now}}}}:{}),
    ...(scope.saved?{hanzi:{in:savedWords??[]}}:{}),
  };
}
