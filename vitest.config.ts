import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolve os aliases configurados no tsconfig.json.
  resolve: {
    tsconfigPaths: true,
  },

  test: {
    globals: true,
    root: './',

    // Limita a execução paralela para reduzir
    // a sobrecarga no ambiente Docker.
    maxWorkers: 2,

    // Executa somente os testes unitários.
    include: ['**/*.spec.ts'],

    // Ignora testes manuais e arquivos gerados.
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      'test/manual/**',
    ],

    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        'src/**/*.d.ts',
        'src/main.ts',
      ],
      reporter: ['text', 'html'],
      reportsDirectory: './coverage/unit',
    },
  },
});