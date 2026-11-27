import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  Timestamp,
  where,
  limit,
} from 'firebase/firestore';
import { db } from './firebase';
import { blogPosts as initialDefaultPosts } from '../data/blogPosts';

export interface BlogPostItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  date: string;
  readTime: string;
  image: string;
  images?: string[];
  excerpt: string;
  content: string;
  author: string;
  authorAvatar?: string;
  addedAt?: Timestamp;
}

const blogCol = collection(db, 'blog');

/**
 * Блог мақалаларын нақты уақытта жаңартып тыңдау (Realtime subscription)
 */
export function subscribeBlogPosts(callback: (posts: BlogPostItem[]) => void) {
  const q = query(blogCol, orderBy('addedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        // Егер Firestore-да әлі жазба жоқ болса, әдепкі мақалаларды көрсетеміз
        callback(
          initialDefaultPosts.map((p) => ({
            ...p,
            id: `default-${p.id}`,
          }))
        );
      } else {
        const list: BlogPostItem[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })) as BlogPostItem[];
        callback(list);
      }
    },
    (err) => {
      console.warn('subscribeBlogPosts fallback:', err);
      callback(
        initialDefaultPosts.map((p) => ({
          ...p,
          id: `default-${p.id}`,
        }))
      );
    }
  );
}

/**
 * Барлық блог мақалаларын алу
 */
export async function getBlogPosts(): Promise<BlogPostItem[]> {
  try {
    const q = query(blogCol, orderBy('addedAt', 'desc'));
    const snapshot = await getDocs(q);
    if (snapshot.empty) {
      return initialDefaultPosts.map((p) => ({
        ...p,
        id: `default-${p.id}`,
      }));
    }
    return snapshot.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as BlogPostItem[];
  } catch (err) {
    console.warn('getBlogPosts fallback:', err);
    return initialDefaultPosts.map((p) => ({
      ...p,
      id: `default-${p.id}`,
    }));
  }
}

/**
 * Белгілі бір мақаланы slug бойынша табу
 */
export async function getBlogPostBySlug(slug: string): Promise<BlogPostItem | null> {
  try {
    const q = query(blogCol, where('slug', '==', slug), limit(1));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      const docData = snapshot.docs[0];
      return { id: docData.id, ...docData.data() } as BlogPostItem;
    }
  } catch (err) {
    console.warn('getBlogPostBySlug firestore error:', err);
  }

  // Fallback to initialDefaultPosts
  const found = initialDefaultPosts.find((p) => p.slug === slug);
  if (found) {
    return {
      ...found,
      id: `default-${found.id}`,
    };
  }

  return null;
}

/**
 * Жаңа мақала қосу
 */
export async function addBlogPost(post: Omit<BlogPostItem, 'id' | 'addedAt'>) {
  return addDoc(blogCol, {
    ...post,
    addedAt: Timestamp.now(),
  });
}

/**
 * Мақаланы жаңарту
 */
export async function updateBlogPost(id: string, post: Partial<BlogPostItem>) {
  return updateDoc(doc(db, 'blog', id), post);
}

/**
 * Мақаланы өшіру
 */
export async function deleteBlogPost(id: string) {
  return deleteDoc(doc(db, 'blog', id));
}

/**
 * Әдепкі мақалаларды Firestore-ға бір рет көшіріп импорттау (Seed)
 */
export async function seedDefaultBlogPosts() {
  for (const p of initialDefaultPosts) {
    await addDoc(blogCol, {
      slug: p.slug,
      title: p.title,
      category: p.category,
      date: p.date,
      readTime: p.readTime,
      image: p.image,
      excerpt: p.excerpt,
      content: p.content,
      author: p.author,
      authorAvatar: p.authorAvatar || '',
      addedAt: Timestamp.now(),
    });
  }
}
