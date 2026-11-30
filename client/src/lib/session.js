import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import { api } from './api.js';
import { authClient } from './auth.js';

/** Backend cookie session + the Digione profile fields used by the interface. */
export function useSession() {
  const session = authClient.useSession();
  const user = session.data?.user ?? null;
  const profile = user ? {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.image ?? null,
    isSeller: user.role === 'partner',
    storeName: user.partnerProfile?.storeName ?? user.storeName ?? null,
    bio: user.partnerProfile?.bio ?? user.bio ?? null,
  } : null;

  return {
    user,
    profile,
    isPending: session.isPending,
    isSignedIn: Boolean(user),
  };
}

/** Returns a function that runs `action` if signed in, otherwise sends the user to sign in and back. */
export function useRequireAuth() {
  const { isSignedIn } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  return (action) => {
    if (isSignedIn) return action();
    navigate(`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`);
  };
}

export function useWishlistToggle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, on }) => (on ? api.put(`/wishlist/${productId}`) : api.del(`/wishlist/${productId}`)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['product'] });
    },
  });
}

export async function signOut(queryClient) {
  await authClient.signOut();
  queryClient.clear();
}
