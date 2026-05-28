import 'package:flutter_test/flutter_test.dart';
import 'package:nfc_transporte/core/validators.dart';

void main() {
  group('Validators.email', () {
    test('rechaza vacío', () => expect(Validators.email(''), isNotNull));
    test('rechaza espacios', () => expect(Validators.email('  '), isNotNull));
    test('rechaza sin @', () => expect(Validators.email('foo'), isNotNull));
    test('rechaza sin dominio', () => expect(Validators.email('foo@'), isNotNull));
    test('acepta válido', () => expect(Validators.email('foo@example.com'), isNull));
    test('acepta con +', () => expect(Validators.email('foo+bar@example.com'), isNull));
    test('acepta con .', () => expect(Validators.email('foo.bar@a.b.c'), isNull));
  });

  group('Validators.password', () {
    test('rechaza menos de 10 chars',
        () => expect(Validators.password('P@ssw0rd'), isNotNull));
    test('rechaza sin mayúscula',
        () => expect(Validators.password('p@ssw0rd123'), isNotNull));
    test('rechaza sin minúscula',
        () => expect(Validators.password('P@SSW0RD123'), isNotNull));
    test('rechaza sin dígito',
        () => expect(Validators.password('P@sswordddd'), isNotNull));
    test('rechaza sin símbolo',
        () => expect(Validators.password('Password1234'), isNotNull));
    test('acepta cumpliendo todo',
        () => expect(Validators.password('P@ssword1234'), isNull));
  });

  group('Validators.confirm', () {
    test('rechaza si no coinciden',
        () => expect(Validators.confirm('a', 'b'), isNotNull));
    test('acepta si coinciden',
        () => expect(Validators.confirm('same', 'same'), isNull));
  });

  group('Validators.phone', () {
    test('opcional (vacío OK)', () => expect(Validators.phone(''), isNull));
    test('acepta +34', () => expect(Validators.phone('+34600111222'), isNull));
    test('acepta con espacios',
        () => expect(Validators.phone('+34 600 11 22 33'), isNull));
    test('rechaza letras', () => expect(Validators.phone('abc'), isNotNull));
    test('rechaza muy corto', () => expect(Validators.phone('123'), isNotNull));
  });

  group('Validators.required', () {
    test('rechaza null',
        () => expect(Validators.required(null, field: 'X'), contains('X')));
    test('rechaza vacío',
        () => expect(Validators.required('  ', field: 'X'), contains('X')));
    test('acepta valor', () => expect(Validators.required('a'), isNull));
  });
}
