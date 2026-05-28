import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_exception.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/error_banner.dart';
import '../../../core/widgets/primary_button.dart';
import '../data/incidents_repository.dart';

/// Pantalla para reportar incidencias al operador.
///
/// Categorías cerradas alineadas con el backend.
class IncidentReportScreen extends ConsumerStatefulWidget {
  const IncidentReportScreen({super.key});

  @override
  ConsumerState<IncidentReportScreen> createState() => _IncidentReportScreenState();
}

class _IncidentReportScreenState extends ConsumerState<IncidentReportScreen> {
  static const _categories = <(String, String)>[
    ('payment', 'Problema con un pago'),
    ('card_lost', 'Tarjeta perdida'),
    ('card_blocked', 'Tarjeta bloqueada por error'),
    ('validator_broken', 'Validador no funciona'),
    ('refund_request', 'Solicitud de reembolso'),
    ('general_complaint', 'Reclamación general'),
    ('suggestion', 'Sugerencia'),
    ('other', 'Otro'),
  ];

  String _category = 'general_complaint';
  final _title = TextEditingController();
  final _description = TextEditingController();
  bool _loading = false;
  bool _sent = false;
  String? _error;
  String? _titleError;
  String? _descError;

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _titleError = _title.text.trim().length < 5 ? 'Mínimo 5 caracteres' : null;
      _descError = _description.text.trim().length < 10 ? 'Mínimo 10 caracteres' : null;
      _error = null;
    });
    if (_titleError != null || _descError != null) return;
    setState(() => _loading = true);
    try {
      await ref.read(incidentsRepositoryProvider).create(
            category: _category,
            title: _title.text.trim(),
            description: _description.text.trim(),
          );
      if (mounted) setState(() => _sent = true);
    } on ApiException catch (e) {
      setState(() => _error = e.userMessage);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_sent) {
      return Scaffold(
        appBar: AppBar(title: const Text('Incidencia enviada')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                const Icon(Icons.check_circle_outline, size: 80, color: Colors.green),
                const SizedBox(height: 16),
                Text(
                  'Hemos recibido tu incidencia',
                  style: Theme.of(context).textTheme.titleLarge,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  'Nuestro equipo de soporte la revisará y te responderá lo antes posible.',
                  style: Theme.of(context).textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                PrimaryButton(
                  label: 'Volver',
                  onPressed: () => Navigator.of(context).pop(),
                  icon: Icons.arrow_back,
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Reportar incidencia')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              if (_error != null) ...<Widget>[
                ErrorBanner(message: _error!, onDismiss: () => setState(() => _error = null)),
                const SizedBox(height: 16),
              ],
              Text('Categoría', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                value: _category,
                items: _categories
                    .map((c) => DropdownMenuItem<String>(value: c.$1, child: Text(c.$2)))
                    .toList(),
                onChanged: (v) => setState(() => _category = v ?? _category),
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: _title,
                label: 'Asunto',
                hint: 'Resume el problema en una frase',
                textInputAction: TextInputAction.next,
                errorText: _titleError,
              ),
              const SizedBox(height: 12),
              Expanded(
                child: TextField(
                  controller: _description,
                  decoration: InputDecoration(
                    labelText: 'Descripción',
                    hintText: 'Cuéntanos qué pasó, dónde y cuándo',
                    errorText: _descError,
                    alignLabelWithHint: true,
                  ),
                  maxLines: null,
                  expands: true,
                  textAlignVertical: TextAlignVertical.top,
                ),
              ),
              const SizedBox(height: 16),
              PrimaryButton(
                label: 'Enviar incidencia',
                icon: Icons.send,
                isLoading: _loading,
                onPressed: _submit,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
