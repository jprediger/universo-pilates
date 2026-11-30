import { createHash } from 'node:crypto';
import { inArray, sql } from 'drizzle-orm';
import type { Db } from './db';
import { categories, exerciseCategories, exercises } from './schema';

const seedCategories = [
  { slug: 'stretching', name: 'Alongamento' },
  { slug: 'strength', name: 'Força' },
] as const;

type Slug = (typeof seedCategories)[number]['slug'];
type SeedExercise = { name: string; categories: Slug[]; description: string };

/** The global, read-only exercise library. Names stay in English, as Brazilian studios use them. */
export const seedExercises: SeedExercise[] = [
  {
    name: 'The Hundred',
    categories: ['strength'],
    description:
      'Deitado de costas, com as pernas em mesa ou estendidas a cerca de 45°, eleve a cabeça e os ombros olhando para o abdômen e estenda os braços ao lado do corpo, um pouco acima do solo. Bombeie os braços para cima e para baixo em movimentos curtos e vigorosos. Inspire por cinco bombeadas e expire por cinco, até completar cem. Mantenha o abdômen firme e a lombar estável.',
  },
  {
    name: 'Roll Up',
    categories: ['strength', 'stretching'],
    description:
      'Deitado de costas, com as pernas estendidas e unidas e os braços estendidos acima da cabeça. Leve os braços à frente e enrole a coluna, vértebra por vértebra, até sentar e alongar o tronco sobre as pernas; depois desça enrolando devagar até deitar. Inspire para iniciar e expire enquanto enrola a coluna. O movimento vem do abdômen, sem impulso.',
  },
  {
    name: 'Single Leg Circle',
    categories: ['strength'],
    description:
      'Deitado de costas, com uma perna estendida no solo e a outra estendida em direção ao teto. Desenhe círculos com a perna elevada, cruzando a linha do corpo e voltando, sem que o quadril se mova. Faça de cinco a oito círculos em cada sentido e troque de perna. Inspire em metade do círculo e expire na outra metade.',
  },
  {
    name: 'Rolling Like a Ball',
    categories: ['strength'],
    description:
      'Sentado, abrace as canelas com os joelhos junto ao peito, a coluna arredondada e os pés fora do solo, em equilíbrio logo atrás dos ísquios. Role para trás até a base das escápulas e volte ao equilíbrio sem tocar os pés no chão. Inspire ao rolar para trás e expire ao voltar. Mantenha a forma de bola do início ao fim e não role sobre a cabeça ou o pescoço.',
  },
  {
    name: 'Single Leg Stretch',
    categories: ['strength'],
    description:
      'Deitado de costas, com a cabeça e os ombros elevados, leve um joelho ao peito e estenda a outra perna a cerca de 45°. A mão do lado do joelho dobrado segura o tornozelo e a outra segura o joelho. Troque as pernas de forma ritmada, mantendo o tronco parado. Expire a cada troca e mantenha a lombar estável.',
  },
  {
    name: 'Double Leg Stretch',
    categories: ['strength'],
    description:
      'Deitado de costas, com a cabeça e os ombros elevados, abrace os dois joelhos junto ao peito. Inspire estendendo ao mesmo tempo os braços acima da cabeça e as pernas à frente, a cerca de 45°. Expire circulando os braços para os lados e trazendo os joelhos de volta ao peito. O tronco permanece elevado e o abdômen firme durante todo o movimento.',
  },
  {
    name: 'Spine Stretch Forward',
    categories: ['stretching'],
    description:
      'Sentado com a coluna ereta, as pernas estendidas e afastadas na largura do tapete, os pés flexionados e os braços estendidos à frente na altura dos ombros. Expire e enrole a coluna para a frente, começando pela cabeça, como se desenhasse um C sobre uma bola. Inspire e desenrole até voltar a sentar alto. O quadril fica parado, com os ísquios apoiados.',
  },
  {
    name: 'Open Leg Rocker',
    categories: ['strength', 'stretching'],
    description:
      'Sentado em equilíbrio atrás dos ísquios, segure os tornozelos com as pernas estendidas e afastadas em V. Role para trás até a base das escápulas e volte ao equilíbrio sem perder a forma do corpo. Inspire ao rolar para trás e expire ao voltar. O abdômen controla o balanço; não role sobre o pescoço.',
  },
  {
    name: 'Saw',
    categories: ['stretching'],
    description:
      'Sentado com as pernas estendidas e afastadas um pouco além da largura do quadril e os braços abertos na altura dos ombros. Gire o tronco para um lado e, ao expirar, leve a mão oposta em direção ao dedo mínimo do pé, como se serrasse, enquanto o outro braço se estende para trás. Inspire voltando ao centro e repita para o outro lado. Mantenha os dois ísquios apoiados durante a rotação.',
  },
  {
    name: 'Swan',
    categories: ['strength', 'stretching'],
    description:
      'Deitado de bruços, com as mãos apoiadas no solo perto dos ombros e as pernas estendidas. Inspire e estenda os braços aos poucos, elevando a cabeça, o peito e o tronco em uma extensão longa da coluna. Expire e desça com controle. Mantenha o abdômen ativo e os ombros longe das orelhas, alongando a coluna em vez de comprimir a lombar.',
  },
  {
    name: 'Single Leg Kick',
    categories: ['strength'],
    description:
      'Deitado de bruços, apoiado nos antebraços, com os cotovelos sob os ombros e o peito elevado. Flexione um joelho e leve o calcanhar em direção ao glúteo em dois chutes ritmados, depois estenda a perna de volta enquanto a outra começa. Mantenha o abdômen firme e o quadril apoiado no tapete. Expire nos chutes.',
  },
  {
    name: 'Neck Pull',
    categories: ['strength', 'stretching'],
    description:
      'Deitado de costas, com as pernas estendidas e afastadas na largura do quadril e as mãos atrás da cabeça, cotovelos abertos. Expire enrolando a coluna até sentar e alongar o tronco à frente; inspire sentando alto e expire descendo vértebra por vértebra. Não puxe a cabeça com as mãos: a força vem do abdômen.',
  },
  {
    name: 'Side Kick',
    categories: ['strength'],
    description:
      'Deitado de lado, com o corpo alinhado na borda de trás do tapete, a cabeça apoiada na mão e as pernas um pouco à frente do quadril. Eleve a perna de cima até a altura do quadril, leve-a à frente em dois tempos e depois para trás, alongando. Mantenha o tronco e o quadril parados. Inspire ao levar a perna à frente e expire ao levar para trás.',
  },
  {
    name: 'Teaser',
    categories: ['strength'],
    description:
      'Deitado de costas, com as pernas estendidas a cerca de 45° e os braços acima da cabeça. Leve os braços à frente e enrole a coluna até se equilibrar sobre os ísquios, formando um V com o corpo, com os braços paralelos às pernas. Desça vértebra por vértebra com controle. Expire ao subir e use o abdômen, não o impulso.',
  },
  {
    name: 'Swimming',
    categories: ['strength'],
    description:
      'Deitado de bruços, com os braços e as pernas estendidos, eleve um pouco do solo a cabeça, o peito, os braços e as pernas. Alterne braço e perna opostos em movimentos pequenos e rápidos, como se nadasse. Inspire por cinco tempos e expire por cinco. Mantenha o abdômen firme e o pescoço alongado, com o olhar para baixo.',
  },
  {
    name: 'Shoulder Bridge',
    categories: ['strength'],
    description:
      'Deitado de costas, com os joelhos flexionados, os pés apoiados na largura do quadril e os braços ao lado do corpo. Eleve o quadril formando uma ponte dos ombros aos joelhos. Estenda uma perna em direção ao teto, desça-a estendida até perto do solo e suba de novo algumas vezes; depois troque de perna. Mantenha o quadril alto e nivelado, com a respiração contínua.',
  },
  {
    name: 'Spine Twist',
    categories: ['stretching'],
    description:
      'Sentado com a coluna ereta, as pernas estendidas e unidas, os pés flexionados e os braços abertos na altura dos ombros. Expire girando o tronco para um lado em dois tempos, crescendo a cada rotação, e inspire voltando ao centro. Repita para o outro lado. O quadril e as pernas ficam parados; a rotação acontece na coluna.',
  },
  {
    name: 'Mermaid',
    categories: ['stretching'],
    description:
      'Sentado com as pernas dobradas para um lado, eleve o braço do lado oposto às pernas e incline o tronco sobre elas, alongando toda a lateral do corpo. Depois apoie essa mão no solo e incline para o lado contrário, com o outro braço acima da cabeça. Inspire ao alongar e expire ao voltar, mantendo os ísquios o mais apoiados possível. Também pode ser feito no Reformer ou na Chair.',
  },
  {
    name: 'Leg Pull Front',
    categories: ['strength'],
    description:
      'Em prancha alta, com as mãos sob os ombros e o corpo em linha reta da cabeça aos calcanhares. Eleve uma perna estendida, flexione e estenda o tornozelo e devolva o pé ao solo; alterne as pernas. Mantenha o quadril parado e o abdômen firme. Inspire ao elevar a perna e expire ao descer.',
  },
  {
    name: 'Footwork no Reformer',
    categories: ['strength'],
    description:
      'Deitado no carrinho do Reformer, com a cabeça no apoio, os ombros junto às ombreiras e os pés na barra (calcanhares, dedos ou em V). Estenda as pernas empurrando o carrinho e volte com controle, resistindo às molas. Mantenha a pelve neutra e os joelhos alinhados com os pés. Expire ao estender e inspire ao voltar.',
  },
  {
    name: 'Elephant',
    categories: ['strength', 'stretching'],
    description:
      'Em pé no carrinho do Reformer, com os calcanhares junto às ombreiras e as mãos na barra, forme um V invertido com o corpo, a coluna arredondada e o olhar para as pernas. Empurre o carrinho para trás com as pernas e traga-o de volta usando o abdômen, sem mover o tronco e os braços. Expire ao trazer o carrinho. Alonga a parte de trás das pernas enquanto trabalha o controle do centro.',
  },
  {
    name: 'Long Stretch',
    categories: ['strength'],
    description:
      'No Reformer, em prancha alta com as mãos na barra, a parte da frente dos pés no apoio de cabeça e os calcanhares contra as ombreiras, o corpo em linha reta. Empurre o carrinho para trás movendo o corpo inteiro a partir dos ombros e traga-o de volta, sem deixar o quadril subir ou cair. Inspire ao empurrar e expire ao voltar. Mantenha o abdômen firme e as escápulas estáveis.',
  },
  {
    name: 'Stomach Massage',
    categories: ['strength'],
    description:
      'Sentado na frente do carrinho do Reformer, com a parte da frente dos pés na barra, a coluna arredondada e as mãos apoiadas na borda do carrinho. Estenda as pernas, eleve e abaixe os calcanhares uma vez e dobre os joelhos para voltar, sem perder a forma da coluna. Expire ao estender as pernas e mantenha o abdômen recolhido.',
  },
  {
    name: 'Frog',
    categories: ['strength'],
    description:
      'Deitado no Reformer, com as alças nos pés, os joelhos flexionados e abertos e os calcanhares unidos (posição de sapo). Estenda as pernas a cerca de 45° e volte à posição de sapo com controle, resistindo às molas. Mantenha a pelve estável, sem arquear a lombar. Expire ao estender as pernas.',
  },
  {
    name: 'Short Box – Round Back',
    categories: ['strength'],
    description:
      'Sentado sobre a short box no Reformer, com os pés presos sob a alça e os braços estendidos à frente. Arredonde a coluna em C e, ao expirar, incline o tronco para trás até onde conseguir manter essa forma; inspire e volte à posição inicial. O movimento vem do abdômen, sem tensionar o pescoço.',
  },
  {
    name: 'Short Box – Twist',
    categories: ['strength', 'stretching'],
    description:
      'Sentado sobre a short box no Reformer, com os pés presos sob a alça, a coluna ereta e os braços abertos na altura dos ombros. Gire o tronco para um lado, incline-se em diagonal mantendo a coluna longa, volte e desfaça a rotação. Repita para o outro lado. Expire na rotação e mantenha o quadril parado.',
  },
  {
    name: 'Cat Stretch (Cadillac)',
    categories: ['stretching'],
    description:
      'Ajoelhado na mesa do Cadillac, de frente para a barra de empurrar (push-through), com as mãos nela. Expire arredondando a coluna e levando o quadril para trás; depois inspire empurrando a barra à frente e alongando a coluna até o tronco ficar quase paralelo à mesa. Volte com controle, com o abdômen ativo e os ombros longe das orelhas.',
  },
];

/**
 * Stable id per seed exercise name, so reseeding updates rows instead of duplicating them.
 * shortcut: renaming a seed exercise creates a new row and leaves the old one; archive the old id in a migration if that happens.
 */
export function seedExerciseId(name: string): string {
  const h = createHash('sha256').update(`seed-exercise:${name}`).digest('hex');
  // Shaped as a version-8 (custom) RFC 9562 UUID.
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Idempotent: upserts the categories and seed exercises. Runs on every API start, after migrations. */
export async function seedDatabase(db: Db) {
  await db.transaction(async (tx) => {
    const cats = await tx
      .insert(categories)
      .values([...seedCategories])
      .onConflictDoUpdate({ target: categories.slug, set: { name: sql`excluded.name` } })
      .returning({ id: categories.id, slug: categories.slug });
    const categoryId = new Map(cats.map((c) => [c.slug, c.id]));

    const rows = seedExercises.map((e) => ({
      id: seedExerciseId(e.name),
      studioId: null,
      name: e.name,
      description: e.description,
    }));
    await tx
      .insert(exercises)
      .values(rows)
      .onConflictDoUpdate({
        target: exercises.id,
        set: { name: sql`excluded.name`, description: sql`excluded.description` },
      });

    const ids = rows.map((r) => r.id);
    await tx.delete(exerciseCategories).where(inArray(exerciseCategories.exerciseId, ids));
    await tx.insert(exerciseCategories).values(
      seedExercises.flatMap((e) =>
        e.categories.map((slug) => ({
          exerciseId: seedExerciseId(e.name),
          // Every slug used above is in seedCategories, which were just upserted.
          categoryId: categoryId.get(slug) as string,
        })),
      ),
    );
  });
}
