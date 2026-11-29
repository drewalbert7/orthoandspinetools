import { Router, Request, Response } from 'express';
import { param, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { prisma } from '../lib/prisma';
import {
  buildCommunityNotFoundShareHtml,
  buildCommunityShareHtml,
  buildImplantNotFoundShareHtml,
  buildImplantShareHtml,
  buildNotFoundShareHtml,
  buildPageShareHtml,
  buildPostShareHtml,
  buildUserNotFoundShareHtml,
  buildUserShareHtml,
  siteOriginFromRequest,
  type OgPageKey,
  type OgPostPayload,
  SHARE_PAGES,
} from '../lib/postOgPreviewHtml';
import { PUBLIC_IMPLANT_STATUSES } from '../lib/implantSearch';
import { specialtyLabel } from '../lib/implantSpecialties';

const router = Router();

const shareCache = 'public, max-age=120, stale-while-revalidate=300';

router.get(
  '/post/:id',
  [param('id').isString().isLength({ min: 1, max: 128 }).withMessage('Invalid id')],
  asyncHandler(async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).type('text/plain').send('Bad request');
      return;
    }

    const { id } = req.params;
    const origin = siteOriginFromRequest(req);

    const post = await prisma.post.findFirst({
      where: { id, isDeleted: false },
      select: {
        id: true,
        title: true,
        content: true,
        createdAt: true,
        updatedAt: true,
        author: {
          select: {
            firstName: true,
            lastName: true,
            username: true,
          },
        },
        type: true,
        community: {
          select: {
            name: true,
            slug: true,
          },
        },
        tags: {
          select: {
            tag: { select: { name: true } },
          },
        },
        attachments: {
          select: {
            mimeType: true,
            optimizedUrl: true,
            cloudinaryUrl: true,
            thumbnailUrl: true,
            path: true,
          },
        },
        _count: {
          select: {
            comments: { where: { isDeleted: false } },
          },
        },
      },
    });

    if (!post) {
      const html = buildNotFoundShareHtml(origin, id);
      res.status(404).type('html').set('Cache-Control', 'public, max-age=60').send(html);
      return;
    }

    const payload: OgPostPayload = {
      id: post.id,
      title: post.title,
      content: post.content,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
      author: post.author,
      community: post.community,
      type: post.type,
      tagNames: post.tags.map((row) => row.tag.name).filter(Boolean),
      attachments: post.attachments,
    };

    const html = buildPostShareHtml(payload, origin, post._count?.comments ?? 0);
    res.status(200).type('html').set('Cache-Control', shareCache).send(html);
  })
);

router.get(
  '/community/:slug',
  [param('slug').trim().isLength({ min: 1, max: 64 }).withMessage('Invalid slug')],
  asyncHandler(async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).type('text/plain').send('Bad request');
      return;
    }

    const { slug } = req.params;
    const origin = siteOriginFromRequest(req);

    const community = await prisma.community.findFirst({
      where: {
        OR: [{ slug }, { id: slug }],
        isActive: true,
      },
      select: {
        name: true,
        slug: true,
        description: true,
        profileImage: true,
        bannerImage: true,
        _count: {
          select: {
            members: true,
            posts: { where: { isDeleted: false } },
          },
        },
      },
    });

    if (!community) {
      const html = buildCommunityNotFoundShareHtml(origin, slug);
      res.status(404).type('html').set('Cache-Control', 'public, max-age=60').send(html);
      return;
    }

    const html = buildCommunityShareHtml(
      {
        name: community.name,
        slug: community.slug,
        description: community.description,
        profileImage: community.profileImage,
        bannerImage: community.bannerImage,
        memberCount: community._count.members,
        postCount: community._count.posts,
      },
      origin
    );
    res.status(200).type('html').set('Cache-Control', shareCache).send(html);
  })
);

router.get(
  '/user/:username',
  [param('username').trim().isLength({ min: 1, max: 64 }).withMessage('Invalid username')],
  asyncHandler(async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).type('text/plain').send('Bad request');
      return;
    }

    const { username } = req.params;
    const origin = siteOriginFromRequest(req);

    const user = await prisma.user.findFirst({
      where: {
        username: { equals: username, mode: 'insensitive' },
        isActive: true,
      },
      select: {
        username: true,
        firstName: true,
        lastName: true,
        specialty: true,
        bio: true,
        profileImage: true,
        _count: {
          select: {
            posts: { where: { isDeleted: false } },
            comments: { where: { isDeleted: false } },
          },
        },
      },
    });

    if (!user) {
      const html = buildUserNotFoundShareHtml(origin, username);
      res.status(404).type('html').set('Cache-Control', 'public, max-age=60').send(html);
      return;
    }

    const html = buildUserShareHtml(
      {
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        specialty: user.specialty,
        bio: user.bio,
        profileImage: user.profileImage,
        postsCount: user._count.posts,
        commentsCount: user._count.comments,
      },
      origin
    );
    res.status(200).type('html').set('Cache-Control', shareCache).send(html);
  })
);

router.get(
  '/implant/:slug',
  [param('slug').trim().isLength({ min: 1, max: 120 }).withMessage('Invalid slug')],
  asyncHandler(async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).type('text/plain').send('Bad request');
      return;
    }

    const slug = String(req.params.slug || '')
      .trim()
      .replace(/\.md$/i, '');
    const origin = siteOriginFromRequest(req);

    const implant = await prisma.implant.findFirst({
      where: {
        slug,
        status: { in: [...PUBLIC_IMPLANT_STATUSES] },
      },
      select: {
        slug: true,
        brandName: true,
        systemName: true,
        company: true,
        specialty: true,
        anatomy: true,
        deviceClass: true,
        description: true,
        seoTitle: true,
        seoDescription: true,
        aiRating: true,
        status: true,
        images: {
          select: { kind: true, url: true, alt: true, sortOrder: true },
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!implant) {
      const html = buildImplantNotFoundShareHtml(origin, slug);
      res.status(404).type('html').set('Cache-Control', 'public, max-age=60').send(html);
      return;
    }

    const product =
      implant.images.find((i) => i.kind === 'product') || implant.images[0] || null;

    const html = buildImplantShareHtml(
      {
        slug: implant.slug,
        brandName: implant.brandName,
        systemName: implant.systemName,
        company: implant.company,
        specialty: implant.specialty,
        specialtyLabel: specialtyLabel(implant.specialty),
        anatomy: implant.anatomy,
        deviceClass: implant.deviceClass,
        description: implant.description,
        seoTitle: implant.seoTitle,
        seoDescription: implant.seoDescription,
        aiRating: implant.aiRating,
        status: implant.status,
        productImageUrl: product?.url ?? null,
        productImageAlt: product?.alt ?? null,
      },
      origin
    );
    res.status(200).type('html').set('Cache-Control', shareCache).send(html);
  })
);

const PAGE_SLUGS = Object.keys(SHARE_PAGES) as OgPageKey[];

router.get(
  '/page/:slug',
  [param('slug').trim().isIn(PAGE_SLUGS).withMessage('Invalid page')],
  asyncHandler(async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).type('text/plain').send('Bad request');
      return;
    }

    const slug = req.params.slug as OgPageKey;
    const origin = siteOriginFromRequest(req);
    const html = buildPageShareHtml(slug, origin);
    res.status(200).type('html').set('Cache-Control', shareCache).send(html);
  })
);

export default router;
