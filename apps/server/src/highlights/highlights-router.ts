import { RandomHighlightResponse } from '@koinsight/common/types';
import { Request, Response, Router } from 'express';
import { AnnotationsRepository } from '../annotations/annotations-repository';

const router = Router();

/**
 * A random highlight. `except` is the one on screen: it is returned again only when
 * there is no other text to show.
 */
router.get('/random', async (req: Request, res: Response) => {
  const except = Number(req.query.except);
  const highlight = await AnnotationsRepository.getRandomHighlight(
    Number.isInteger(except) ? except : undefined
  );

  const response: RandomHighlightResponse = { highlight: highlight ?? null };
  res.status(200).json(response);
});

export { router as highlightsRouter };
