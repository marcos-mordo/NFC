/// Validadores reutilizables para los formularios.
///
/// Devuelven `null` si el valor es válido, o un mensaje en español listo
/// para mostrar bajo el campo. Mismo regex de password que el backend.
abstract final class Validators {
  static String? email(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return 'El email es obligatorio';
    final regex = RegExp(r'^[\w.+-]+@[\w-]+\.[\w.-]+$');
    if (!regex.hasMatch(v)) return 'Email inválido';
    return null;
  }

  static String? required(String? value, {String field = 'Este campo'}) {
    if (value == null || value.trim().isEmpty) return '$field es obligatorio';
    return null;
  }

  static String? password(String? value) {
    final v = value ?? '';
    if (v.length < 10) return 'Mínimo 10 caracteres';
    final regex = RegExp(r'^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$');
    if (!regex.hasMatch(v)) {
      return 'Debe incluir mayúscula, minúscula, dígito y símbolo';
    }
    return null;
  }

  static String? confirm(String? value, String original) {
    if (value != original) return 'Las contraseñas no coinciden';
    return null;
  }

  static String? phone(String? value) {
    final v = value?.trim() ?? '';
    if (v.isEmpty) return null; // opcional
    final regex = RegExp(r'^\+?[0-9 ]{7,30}$');
    if (!regex.hasMatch(v)) return 'Formato de teléfono inválido';
    return null;
  }
}
