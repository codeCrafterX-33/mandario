import type { PrismaClient } from '@/generated/prisma/client';

/** A course import can recreate a word, but not a learner's history. */
export async function deleteUnreviewedVocabulary(db:Pick<PrismaClient,'vocabularyItem'>,id:string) {
  try {
    const result=await db.vocabularyItem.deleteMany({where:{id,trackId:null,progress:{none:{}},reviewReceipts:{none:{}}}});
    return result.count===1;
  } catch(error) {
    // Restrictive database FKs also cover a concurrent first answer after the check.
    if ((error as {code?:string}).code==='P2003') return false;
    throw error;
  }
}

/** An updated curriculum may retire a word; its old study records remain readable. */
export async function archiveRetiredCourseWords(
  db: Pick<PrismaClient, 'vocabularyItem'>, trackId: string, validIds: string[], now = new Date(),
) {
  return db.vocabularyItem.updateMany({
    where: { trackId, id: { notIn: validIds }, archivedAt: null },
    data: { archivedAt: now },
  });
}
