import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  subject?: string[];
  number_of_pages_median?: number;
  first_sentence?: string[];
}

interface SearchBookResult {
  openLibraryKey: string;
  title: string;
  author: string;
  publishedYear: number;
  pageCount: number;
  genres: string[];
  coverUrl: string;
  excerpt: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Search new book titles via Open Library
  app.get('/api/books/search', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery || rawQuery.length < 2) {
      res.status(400).json({ error: 'Please enter at least 2 characters to search for books.' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(
        rawQuery
      )}&limit=16&fields=key,title,author_name,first_publish_year,cover_i,subject,number_of_pages_median,first_sentence`;

      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'LivreBookTracker/1.0',
        },
      });

      if (!response.ok) {
        res.status(502).json({
          error: `Book catalog returned status ${response.status}. Try again or add your book manually.`,
        });
        return;
      }

      const data = (await response.json()) as { docs?: OpenLibraryDoc[] };
      const docs = Array.isArray(data.docs) ? data.docs : [];

      const results: SearchBookResult[] = docs
        .filter((doc) => doc.title && doc.title.trim().length > 0)
        .slice(0, 12)
        .map((doc) => {
          const genres = Array.isArray(doc.subject)
            ? doc.subject
                .filter((s) => typeof s === 'string' && s.trim().length > 0 && s.trim().length <= 36)
                .slice(0, 3)
            : [];

          const excerpt =
            Array.isArray(doc.first_sentence) && typeof doc.first_sentence[0] === 'string'
              ? doc.first_sentence[0].slice(0, 220)
              : '';

          return {
            openLibraryKey: (doc.key || '').slice(0, 120),
            title: (doc.title || '').trim().slice(0, 300),
            author:
              Array.isArray(doc.author_name) && doc.author_name.length > 0
                ? doc.author_name.slice(0, 2).join(', ').slice(0, 200)
                : 'Unknown Author',
            publishedYear:
              typeof doc.first_publish_year === 'number' &&
              doc.first_publish_year > 0 &&
              doc.first_publish_year <= 3000
                ? Math.round(doc.first_publish_year)
                : 0,
            pageCount:
              typeof doc.number_of_pages_median === 'number' &&
              doc.number_of_pages_median > 0 &&
              doc.number_of_pages_median <= 10000
                ? Math.round(doc.number_of_pages_median)
                : 0,
            genres,
            coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : '',
            excerpt,
          };
        });

      res.json({ results });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(504).json({
        error: isAbort
          ? 'The Open Library search timed out. Please try again or log a book manually.'
          : 'Could not reach Open Library right now. You can still add books manually.',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  // Personalized book recommendation engine using Gemini
  app.post('/api/recommendations', async (req, res) => {
    try {
      const { readBooks, wantToReadTitles, mood } = req.body as {
        readBooks?: Array<{
          title?: string;
          author?: string;
          rating?: number;
          review?: string;
          genres?: string[];
        }>;
        wantToReadTitles?: string[];
        mood?: string;
      };

      const safeRead = Array.isArray(readBooks) ? readBooks.slice(0, 40) : [];
      const safeWant = Array.isArray(wantToReadTitles)
        ? wantToReadTitles.filter((t) => typeof t === 'string').slice(0, 40)
        : [];
      const safeMood = typeof mood === 'string' ? mood.trim().slice(0, 200) : '';

      if (safeRead.length === 0 && !safeMood) {
        res.status(400).json({
          error: 'Add at least one finished book or enter a reading mood to generate recommendations.',
        });
        return;
      }

      const historySummary =
        safeRead.length > 0
          ? safeRead
              .map((b, idx) => {
                const stars = b.rating && b.rating > 0 ? `${b.rating}/5 stars` : 'unrated';
                const genres =
                  Array.isArray(b.genres) && b.genres.length > 0 ? b.genres.join(', ') : 'General';
                const reviewText = b.review ? ` — Review: "${b.review.slice(0, 260)}"` : '';
                return `${idx + 1}. "${b.title}" by ${b.author} (${stars}; Genres: ${genres})${reviewText}`;
              })
              .join('\n')
          : 'No books finished yet.';

      const excludeList = [...safeRead.map((b) => b.title || ''), ...safeWant]
        .filter(Boolean)
        .join(', ');

      const prompt = [
        'You are a thoughtful literary bookseller recommending 5 real, published books tailored to a reader.',
        '',
        'Reader History (books they have read, with ratings and personal reviews):',
        historySummary,
        '',
        excludeList ? `Do NOT recommend any of these books already in their library: ${excludeList}` : '',
        safeMood ? `Reader's current mood or request: "${safeMood}"` : '',
        '',
        'Prioritize books aligned with their highest-rated titles, favorite themes, and prose sensibilities mentioned in their reviews (and steer away from qualities they disliked in lower-rated reviews).',
        'Return exactly 5 real, accurately attributed published books.',
      ]
        .filter(Boolean)
        .join('\n');

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are an editorial literary curator. Always recommend real published books with accurate author names, realistic publication years, page counts, and grounded personal explanations.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Exact title of the recommended published book.',
                },
                author: {
                  type: Type.STRING,
                  description: 'Author full name.',
                },
                publishedYear: {
                  type: Type.INTEGER,
                  description: 'Original publication year.',
                },
                pageCount: {
                  type: Type.INTEGER,
                  description: 'Approximate page count.',
                },
                genres: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2 to 3 concise genre or subject labels.',
                },
                thematicBridge: {
                  type: Type.STRING,
                  description: 'Short 3 to 5 word thematic resonance label.',
                },
                whyItFits: {
                  type: Type.STRING,
                  description:
                    'Two to three warm sentences explaining why this fits their reading history, referencing their ratings or review notes where relevant.',
                },
              },
              required: [
                'title',
                'author',
                'publishedYear',
                'pageCount',
                'genres',
                'thematicBridge',
                'whyItFits',
              ],
            },
          },
        },
      });

      const rawText = (response.text ?? '[]').trim();
      const recommendations = JSON.parse(rawText);

      res.json({ recommendations: Array.isArray(recommendations) ? recommendations : [] });
    } catch (err) {
      console.error('Recommendation error:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate recommendations.';
      if (message.includes('GEMINI_API_KEY') || message.includes('API_KEY_INVALID') || message.includes('403')) {
        res.status(403).json({
          error: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Recommendation quota reached for the moment. Please try again shortly.',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to generate recommendations right now. Please try again.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Livre server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
