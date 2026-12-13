import ExamDetailScreen from "./index";
import { withLearningAccess } from "@/auth/withLearningAccess";

export default withLearningAccess(ExamDetailScreen);
