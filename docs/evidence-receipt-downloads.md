# Evidence receipt downloads

The evidence page offers **Download receipt** alongside the full bundle
export. A receipt is a compact JSON file containing only verification
metadata: receipt version, run identifier, generation time, artifact count,
the optional bundle digest, and each artifact's identifier, name, kind,
sealing time, and optional digest. Artifact contents are never included.

Receipts are bounded to 100 artifacts; larger sets must use the full bundle.
Empty, duplicate, or malformed artifact metadata is rejected instead of
producing a partial receipt. The download filename is derived from the run
identifier with unsafe characters removed. Loading, empty, unauthorized, and
error states disable the control with the reason shown, and download success
or failure is announced without exposing receipt data.
