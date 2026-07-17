import { Router, type IRouter } from "express";
import healthRouter from "./health";
import activitiesRouter from "./activities";
import sessionsRouter from "./sessions";
import achievementsRouter from "./achievements";
import profileRouter from "./profile";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(activitiesRouter);
router.use(sessionsRouter);
router.use(achievementsRouter);
router.use(profileRouter);
router.use(dashboardRouter);

export default router;
