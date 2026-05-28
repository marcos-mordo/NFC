-- Añade flag isTransfer al modelo Trip para soportar transbordo gratuito 60 min.
ALTER TABLE "trips"
  ADD COLUMN "isTransfer" BOOLEAN NOT NULL DEFAULT false;

-- Índice parcial: solo los transbordos. Reduce tamaño respecto a un índice global.
CREATE INDEX "trips_transfer_idx" ON "trips"("cardId","boardedAt")
  WHERE "isTransfer" = true;
