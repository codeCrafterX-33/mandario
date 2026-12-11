import type { PrismaClient } from '@/generated/prisma/client';
import { recordVocabularyProgressAtomic } from './vocabulary-progress';
import type { VocabularyAnswer } from './vocabulary-answer-queue';
export class VocabularyReceiptConflict extends Error {}
export async function recordVocabularyAnswer(db:Pick<PrismaClient,'$transaction'>,userId:string,answer:VocabularyAnswer) {
  const {operationId,vocabularyId,correct}=answer;
  return db.$transaction(async tx=>{
    // The unique receipt serializes simultaneous deliveries of this operation.
    // An uncommitted receipt is never visible without the counter update.
    const claim=await tx.vocabularyReviewReceipt.createMany({data:{userId,operationId,vocabularyId,correct},skipDuplicates:true});
    if (claim.count) {
      const { masteryLevel, nextReviewAt }=await recordVocabularyProgressAtomic(tx,{userId,vocabularyId,correct});
      return {masteryLevel, nextReviewAt};
    }
    const receipt=await tx.vocabularyReviewReceipt.findUniqueOrThrow({where:{userId_operationId:{userId,operationId}},select:{vocabularyId:true,correct:true}});
    if (receipt.vocabularyId!==vocabularyId || receipt.correct!==correct) throw new VocabularyReceiptConflict('This answer does not match its receipt.');
    return tx.vocabularyProgress.findUniqueOrThrow({where:{userId_vocabularyId:{userId,vocabularyId}},select:{masteryLevel:true,nextReviewAt:true}});
  },{isolationLevel:'ReadCommitted'});
}
