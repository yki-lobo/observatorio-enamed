# Observatório ENAMED (2025–2026)

Painel editorial de jornalismo de dados para exploração dos microdados e conceitos oficiais do **Exame Nacional de Avaliação da Formação Médica (ENAMED)** nas edições de **2025** e **2026**, divulgados pelo **INEP/MEC**.

---

## Principais Recursos

- **Ranking de Cursos & Comparação 2025 → 2026**: busca por IES, sigla, município/campus ou código e-MEC (`CO_CURSO`), filtros por UF/macrorregião, categoria administrativa, conceito MEC, CEBAS, favoritos locais e mínimo de concluintes avaliados.
- **Rigor Estatístico & Guardrails**:
  - Junção longitudinal exclusivamente por `CO_CURSO` (sem ambiguidade entre campi como USP São Paulo vs. USP Ribeirão Preto).
  - Ordenação alternativa pelo **limite inferior do Intervalo de Confiança de Wilson (95%)**, evitando que turmas muito pequenas dominem o topo sem contexto.
  - Selos discretos para turmas pequenas (`n < 30`) e para redução acentuada de concluintes avaliados entre edições (`Δn ≤ -35%`).
  - Exportação do recorte filtrado em `.CSV` (codificação UTF-8 com BOM).
- **Evolução 2025 → 2026**: maiores altas e quedas (`Δ pp`), matriz de transição `5×5` interativa de Conceitos MEC e dispersão entre variação do tamanho de turma (`Δn %`) e variação de proficiência (`Δ pp`).
- **Análises & Grandes Áreas Médicas**: distribuição de Conceitos MEC, barras horizontais por categoria administrativa com linha de referência nacional, comparação entre as **5 áreas de 2025** e **7 áreas de 2026**, dispersão (`n × %`) e comparativo dedicado entre **Concluintes (6º ano)** e **Quartanistas (4º ano)** em 2026.
- **Mapa & Estados (27 UFs)**: mapa coroplético monocromático a partir da malha oficial do IBGE e ranking estadual com alternância explícita entre média **ponderada por concluintes** e **simples por curso**.
- **Raio-X Individual & Comparador (até 4 IES)**: painel lateral com histograma de notas (`NT_GER` vs. curva nacional), percentis (`P10`–`P90`), desempenho por área médica e comparativo interno com quartanistas.

---

## Fontes de Dados & Metodologia

Os dados pré-agregados em `public/data/` combinam:

1. **Planilhas oficiais de Conceito Enade/ENAMED Medicina (INEP)**:
   - `conceito_enade_medicina_2025.xlsx` (`348` cursos com conceito, `1` SC, `2` *sub judice*; `39.005` concluintes avaliados; `67,6%` proficientes)
   - `conceito_enamed_2026.xlsx` (`342` cursos com conceito, `10` SC; `26.796` concluintes avaliados; `73,4%` proficientes)
2. **Microdados brutos do ENAMED (INEP)**:
   - Registros com resultado válido (`TP_PRES = 555`) dos arquivos `ARQ1` e `ARQ3` de 2025 e 2026, separando em 2026 **Concluintes** (`NU_ANO_CURSO <= 2027`) e **Quartanistas** (`NU_ANO_CURSO >= 2028`), com divulgação transparente nos cursos em que o preenchimento de `NU_ANO_CURSO` diverge do total oficial de concluintes.

---

## Como Executar Localmente

### 1. Pré-requisitos
- Node.js `22+` (ou `bun`)
- Python `3.12+` (apenas biblioteca padrão, caso deseje reprocessar os microdados)

### 2. Reprocessar os microdados (opcional)
Os arquivos pré-agregados já estão incluídos em `public/data/` e `src/data/brazilMapPaths.ts`. Para gerar novamente a partir dos arquivos do INEP e da malha IBGE em `/tmp/enamed_inspect` (ou `ENAMED_STAGING_DIR`):

```bash
python3 scripts/build_data.py
```

### 3. Instalar dependências e iniciar
```bash
npm install
npm run dev
```

### 4. Build de produção e servidor estático
```bash
npm run build
npm start
```

---

## Aviso Editorial

Projeto independente de visualização de dados públicos sem vínculo institucional com o INEP ou o Ministério da Educação (MEC). Consulte sempre as publicações e notas técnicas oficiais do INEP para fins regulatórios.
