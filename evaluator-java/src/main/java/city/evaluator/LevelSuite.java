package city.evaluator;

import java.util.List;

/** Public and private contracts for the six Boot Sequence Java exercises. */
final class LevelSuite {
    record Case(boolean visible, String input, String expected) {}
    private LevelSuite() {}

    static List<Case> cases(String level) {
        return switch (level) {
            case "D01-N1" -> List.of(
                new Case(true, "", "Hola, Boot Sequence!\n"),
                new Case(false, "", "Hola, Boot Sequence!\n")
            );
            case "D01-N2" -> List.of(
                new Case(true, "", "energia=3\ntemperatura=21.5\nsector=Boot Sequence\n"),
                new Case(false, "", "energia=3\ntemperatura=21.5\nsector=Boot Sequence\n")
            );
            case "D01-N3" -> List.of(
                new Case(true, "17 5\n", "suma=22\ndivision=3.4\n"),
                new Case(false, "8 3\n", "suma=11\ndivision=2.6666667\n"),
                new Case(false, "-9 4\n", "suma=-5\ndivision=-2.25\n"),
                new Case(false, "17 0\n", "suma=17\ndivision=indefinida\n")
            );
            case "D01-N4" -> List.of(
                new Case(true, "Neon azul\n", "longitud=9\nmayusculas=NEON AZUL\n"),
                new Case(false, "Boot\n", "longitud=4\nmayusculas=BOOT\n"),
                new Case(false, "¡Hola!\n", "longitud=6\nmayusculas=¡HOLA!\n")
            );
            case "D01-N5" -> List.of(
                new Case(true, "Ari\n10\n", "Hola, Ari\nenergia=10\n"),
                new Case(false, "Noa\n0\n", "Hola, Noa\nenergia=0\n"),
                new Case(false, "Kai Neo\n27\n", "Hola, Kai Neo\nenergia=27\n")
            );
            case "D01-N6" -> List.of(
                new Case(true, "Ari\n10\n3\n", "Agente=Ari\nenergia=7\nrele=activo\n"),
                new Case(false, "Noa\n4\n4\n", "Agente=Noa\nenergia=0\nrele=sin energia\n"),
                new Case(false, "Kai Neo\n3\n8\n", "Agente=Kai Neo\nenergia=-5\nrele=sin energia\n")
            );
            default -> throw new IllegalArgumentException("Nivel Java desconocido.");
        };
    }
}
