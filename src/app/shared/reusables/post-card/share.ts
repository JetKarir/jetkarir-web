import { Post } from '../../../core/models/interface/post.interface';

/** The system share sheet where there is one, otherwise the link goes to the clipboard (resolves true). */
export async function sharePost(post: Post): Promise<boolean> {
  const url = `${location.origin}/posts/${post.id}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: post.title, url });
      return false;
    }
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    // closing the share sheet is not an error
    return false;
  }
}
