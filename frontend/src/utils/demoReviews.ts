import type { Product } from "@/components/product/Types";

export interface DemoReview {
  reviewerName: string;
  rating: number;
  comment: string;
  verifiedPurchase: false;
  createdAt: string;
  demoOnly: true;
}

const demoRatings = [5, 4, 5];

export function getDemoReviews(product: Product): DemoReview[] {
  if (!import.meta.env.DEV) return [];

  return demoRatings.map((rating, index) => ({
    reviewerName: `Demo Buyer ${index + 1}`,
    rating,
    comment: `Sample review for “${product.title}” — preview content only. Replace with genuine buyer feedback.`,
    verifiedPurchase: false,
    createdAt: new Date(Date.now() - index * 86_400_000).toISOString(),
    demoOnly: true,
  }));
}

export function getProductRating(product: Product) {
  if (product.reviewCount) {
    return { averageRating: product.averageRating ?? 0, reviewCount: product.reviewCount, demoOnly: (product.demoReviewCount ?? 0) > 0 };
  }
  if (import.meta.env.DEV) {
    const ratings = getDemoReviews(product);
    return {
      averageRating: ratings.reduce((sum, review) => sum + review.rating, 0) / ratings.length,
      reviewCount: ratings.length,
      demoOnly: true,
    };
  }
  return { averageRating: 0, reviewCount: 0, demoOnly: false };
}
