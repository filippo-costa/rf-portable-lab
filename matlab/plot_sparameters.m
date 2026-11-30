function plot_sparameters(filename)
% RF Portable Lab: grafici da Touchstone v1 (S1P e S2P, RI/MA/DB).
% Uso: plot_sparameters('datasets/filtro_demo_SIMULATO.s2p')
% Non richiede RF Toolbox. N.B.: non supporta Touchstone v2, noise e mixed-mode.
if nargin < 1
    filename = fullfile('datasets', 'filtro_demo_SIMULATO.s2p');
end
[~, ~, ext] = fileparts(filename);
if strcmpi(ext, '.s1p'), nport = 1;
elseif strcmpi(ext, '.s2p'), nport = 2;
else, error('Supportati soltanto .s1p e .s2p');
end
fid = fopen(filename, 'r');
if fid < 0, error('Impossibile aprire il file: %s', filename); end
cleanupObj = onCleanup(@() fclose(fid)); %#ok<NASGU>
unit = 'GHZ'; format = 'MA'; z0 = 50; vals = [];
while true
    line = fgetl(fid);
    if ~ischar(line), break; end
    p = strfind(line,'!');
    if ~isempty(p), line = line(1:p(1)-1); end
    line = strtrim(line);
    if isempty(line), continue; end
    if line(1) == '['
        error('Touchstone v2 non supportato');
    end
    if line(1) == '#'
        parts = upper(strsplit(strtrim(line(2:end))));
        if numel(parts)<3 || ~strcmp(parts{2},'S')
            error('Intestazione Touchstone non valida');
        end
        unit = parts{1}; format = parts{3};
        ix = find(strcmp(parts,'R'),1);
        if ~isempty(ix), z0 = str2double(parts{ix+1}); end
    else
        v = sscanf(line,'%f').';
        vals = [vals v]; %#ok<AGROW>
    end
end
switch unit
    case 'HZ', scale=1;
    case 'KHZ',scale=1e3;
    case 'MHZ',scale=1e6;
    case 'GHZ',scale=1e9;
    otherwise,error('Unità di frequenza non supportata');
end
step = 1+2*nport^2;
if isempty(vals)||mod(numel(vals),step)~=0
    error('File Touchstone incompleto o formato non valido');
end
rows = reshape(vals,step,[]).';
freq = rows(:,1)*scale;
a = rows(:,2:2:end); b=rows(:,3:2:end);
switch format
    case 'RI', c = complex(a,b);
    case 'MA', c = a.*exp(1j*pi*b/180);
    case 'DB', c = 10.^(a/20).*exp(1j*pi*b/180);
    otherwise,error('Formato Touchstone non supportato');
end
labels = {'S11'}; curves = {c(:,1)};
if nport==2
    % Ordine Touchstone standard: S11, S21, S12, S22.
    labels{end+1}='S21'; curves{end+1}=c(:,2);
end
figure('Name','RF Portable Lab - Touchstone');
subplot(2,1,1); hold on;
for k=1:numel(curves)
    plot(freq/1e9,20*log10(max(abs(curves{k}),1e-12)),'DisplayName',labels{k});
end
xlabel('Frequenza (GHz)');ylabel('Modulo (dB)');grid on;legend show;
title(sprintf('Parametri S, Z_0 = %.1f ohm',z0));
subplot(2,1,2); hold on;
for k=1:numel(curves)
    plot(freq/1e9,unwrap(angle(curves{k}))*180/pi,'DisplayName',labels{k});
end
xlabel('Frequenza (GHz)');ylabel('Fase unwrap (gradi)');grid on;legend show;
if nport==2 && numel(freq)>2
    delay = -gradient(unwrap(angle(c(:,2))),2*pi*mean(diff(freq)));
    fprintf('Ritardo di gruppo mediano S21 = %.4f ns\n',median(delay)*1e9);
end
end
