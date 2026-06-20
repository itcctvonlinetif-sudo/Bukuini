import { Router, type IRouter } from "express";
import healthRouter from "./health";
import usersRouter from "./users";
import friendsRouter from "./friends";
import postsRouter from "./posts";
import conversationsRouter from "./conversations";
import notificationsRouter from "./notifications";
import uploadRouter from "./upload";
import adminRouter from "./admin";
import groupsRouter from "./groups";

const router: IRouter = Router();

router.use(healthRouter);
router.use(usersRouter);
router.use(friendsRouter);
router.use(postsRouter);
router.use(conversationsRouter);
router.use(notificationsRouter);
router.use(uploadRouter);
router.use(adminRouter);
router.use(groupsRouter);

export default router;
