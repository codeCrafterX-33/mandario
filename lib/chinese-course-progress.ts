import type { ChineseLesson } from './chinese-course-types';
type LessonProgressShape = { slug: string; steps: ReadonlyArray<Pick<ChineseLesson['steps'][number], 'id'>> };
export const COURSE_PROGRESS_KEY='mandario:chinese-course:v1';
export function courseProgressStorageKey(userId?: string | null) {
  return `${COURSE_PROGRESS_KEY}:${userId ?? "anon"}`;
}
export type CourseProgress=Record<string,string[]>;
export function readCourseProgress(raw:string|null):CourseProgress{
  try{
    const value:unknown=JSON.parse(raw??'{}');
    if(!value||typeof value!=='object'||Array.isArray(value))return {};
    return Object.fromEntries(Object.entries(value).filter(([,v])=>Array.isArray(v)&&v.every(x=>typeof x==='string')).map(([k,v])=>[k,[...new Set(v as string[])]]));
  }catch{return {}}
}
export function completedLessonSteps(lesson:LessonProgressShape,progress:CourseProgress){
  return lesson.steps.filter(step=>progress[lesson.slug]?.includes(step.id)).map(step=>step.id);
}
export function completeLessonStep(lesson:ChineseLesson,progress:CourseProgress,stepId:string):CourseProgress{
  if(!lesson.steps.some(step=>step.id===stepId))return progress;
  return {...progress,[lesson.slug]:[...new Set([...completedLessonSteps(lesson,progress),stepId])]};
}
export function mergeCourseProgress(a:CourseProgress,b:CourseProgress):CourseProgress{
  const merged:CourseProgress={...a};
  for(const [slug,steps] of Object.entries(b)){
    merged[slug]=[...new Set([...(merged[slug]??[]),...steps])];
  }
  return merged;
}
