import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import activitiesRouter from "./activities";
import sessionsRouter from "./sessions";
import achievementsRouter from "./achievements";
import profileRouter from "./profile";
import dashboardRouter from "./dashboard";
import goalsRouter from "./goals";
import communityRouter from "./community";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(activitiesRouter);
router.use(sessionsRouter);
router.use(achievementsRouter);
router.use(profileRouter);
router.use(dashboardRouter);
router.use(goalsRouter);
router.use(communityRouter);

export default router;
