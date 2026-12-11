import z from 'zod';
import { SSet } from 'nakar-core/set';
import { NoteAuthor } from './NoteAuthor';
import { NoteNodeReference } from './NoteNodeReference';

export class Note {
  // eslint-disable-next-line @typescript-eslint/typedef
  public static readonly schema = z.object({
    id: z.string(),
    content: z.string(),
    nodes: z.array(NoteNodeReference.schema),
    author: NoteAuthor.schema.nullable(),
    dateTime: z.coerce.date().nullable(),
  });

  public readonly id: string;
  public readonly content: string;
  public readonly nodes: SSet<NoteNodeReference>;
  public readonly author: NoteAuthor | null;
  public readonly dateTime: Date | null;

  public constructor(data: {
    id: string;
    content: string;
    nodes: SSet<NoteNodeReference>;
    author: NoteAuthor | null;
    dateTime: Date | null;
  }) {
    this.id = data.id;
    this.content = data.content;
    this.nodes = data.nodes;
    this.author = data.author;
    this.dateTime = data.dateTime;
  }

  public static fromPlain(data: z.infer<typeof Note.schema>): Note {
    return new Note({
      id: data.id,
      content: data.content,
      nodes: new SSet(
        data.nodes.map(
          (n: z.infer<typeof NoteNodeReference.schema>): NoteNodeReference =>
            NoteNodeReference.fromPlain(n),
        ),
      ),
      author: data.author != null ? NoteAuthor.fromPlain(data.author) : null,
      dateTime: data.dateTime,
    });
  }

  public toPlain(): z.infer<typeof Note.schema> {
    return {
      id: this.id,
      content: this.content,
      nodes: this.nodes
        .toArray()
        .map((n: NoteNodeReference): z.infer<typeof NoteNodeReference.schema> =>
          n.toPlain(),
        ),
      author: this.author?.toPlain() ?? null,
      dateTime: this.dateTime,
    };
  }

  public copy(): Note {
    return new Note({
      id: this.id,
      content: this.content,
      nodes: this.nodes.map((n: NoteNodeReference): NoteNodeReference =>
        n.copy(),
      ),
      author: this.author?.copy() ?? null,
      dateTime: this.dateTime,
    });
  }
}
