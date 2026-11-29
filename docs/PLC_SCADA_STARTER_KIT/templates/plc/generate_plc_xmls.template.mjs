import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(
  'c:/Users/dangs/OneDrive/Desktop/COHR2401_MIGRATION_PACK/COHR2401_MIGRATION_PACK/GJS2501/plc/openness/xml_generated'
);
const REF_B5_UDT =
  'C:/Users/dangs/.gemini/antigravity/brain/276b239a-5773-4c23-9190-a00d88b58dc2/scratch/cohr_b5_ref/udts';
const REF_B5_BLK =
  'C:/Users/dangs/.gemini/antigravity/brain/276b239a-5773-4c23-9190-a00d88b58dc2/scratch/cohr_b5_ref/blocks';
const REF_DUMP =
  'C:/Users/dangs/.gemini/antigravity/brain/276b239a-5773-4c23-9190-a00d88b58dc2/scratch/tia_dump/b5_xml';

for (const sub of ['udts', 'FB_Equipment', 'DB_Global', 'DB_Equipment', 'TO', '2_Sequence', '1_OB Call']) {
  fs.mkdirSync(path.join(OUT_DIR, sub), { recursive: true });
}

const DOC_HEAD = `<?xml version="1.0" encoding="utf-8"?>
<Document>
  <Engineering version="V18" />
  <DocumentInfo>
    <Created>2026-11-29T04:00:00Z</Created>
    <ExportSetting>WithDefaults</ExportSetting>
    <InstalledProducts>
      <Product>
        <DisplayName>Totally Integrated Automation Portal</DisplayName>
        <DisplayVersion>V18</DisplayVersion>
      </Product>
      <OptionPackage>
        <DisplayName>TIA Portal Openness</DisplayName>
        <DisplayVersion>V18</DisplayVersion>
      </OptionPackage>
      <Product>
        <DisplayName>STEP 7 Professional</DisplayName>
        <DisplayVersion>V18</DisplayVersion>
      </Product>
    </InstalledProducts>
  </DocumentInfo>`;

function hexId(n) {
  return n.toString(16).toUpperCase();
}

function writeXml(relPath, content) {
  const full = path.join(OUT_DIR, relPath);
  fs.writeFileSync(full, content, 'utf8');
  console.log('Wrote:', relPath);
}

// ---------------------------------------------------------------------------
// 1. Copy exact COHR2401 UDTs & Equipment FBs
// ---------------------------------------------------------------------------
for (const udt of ['RunTime.xml', 'Sensor.xml', 'Control.xml']) {
  fs.copyFileSync(path.join(REF_B5_UDT, udt), path.join(OUT_DIR, 'udts', udt));
  console.log('Copied UDT:', udt);
}

const fbCopies = [
  [path.join(REF_B5_BLK, 'FB_Equipment__FB_ANALOGv01.xml'), 'FB_Equipment/FB_ANALOGv01.xml'],
  [path.join(REF_DUMP, 'FB_Equipment__FB_VFDv01.xml'), 'FB_Equipment/FB_VFDv01.xml'],
  [path.join(REF_B5_BLK, 'FB_Equipment__FB_CVALv01.xml'), 'FB_Equipment/FB_CVALv01.xml'],
  [path.join(REF_B5_BLK, 'FB_Equipment__FB_XVALv01.xml'), 'FB_Equipment/FB_XVALv01.xml'],
];
for (const [src, dst] of fbCopies) {
  fs.copyFileSync(src, path.join(OUT_DIR, dst));
  console.log('Copied FB:', dst);
}

// ---------------------------------------------------------------------------
// 2. DB_Global: AnalogDB, ControlDB, MachineDB, SetPoint, Diagnostic
// ---------------------------------------------------------------------------
function makeGlobalDb(name, number, membersXml) {
  return `${DOC_HEAD}
  <SW.Blocks.GlobalDB ID="0">
    <AttributeList>
      <AutoNumber>true</AutoNumber>
      <DBAccessibleFromOPCUA>true</DBAccessibleFromOPCUA>
      <HeaderAuthor>GJS2501</HeaderAuthor>
      <HeaderFamily>COHR_STD</HeaderFamily>
      <HeaderName />
      <HeaderVersion>1.0</HeaderVersion>
      <Interface><Sections xmlns="http://www.siemens.com/automation/Openness/SW/Interface/v5">
  <Section Name="Static">
${membersXml}
  </Section>
</Sections></Interface>
      <IsOnlyStoredInLoadMemory>false</IsOnlyStoredInLoadMemory>
      <IsRetainMemResEnabled>false</IsRetainMemResEnabled>
      <IsWriteProtectedInAS>false</IsWriteProtectedInAS>
      <MemoryLayout>Optimized</MemoryLayout>
      <MemoryReserve>100</MemoryReserve>
      <Name>${name}</Name>
      <Namespace />
      <Number>${number}</Number>
      <ProgrammingLanguage>DB</ProgrammingLanguage>
    </AttributeList>
    <ObjectList>
      <MultilingualText ID="1" CompositionName="Comment"><ObjectList><MultilingualTextItem ID="2" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text /></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
      <MultilingualText ID="3" CompositionName="Title"><ObjectList><MultilingualTextItem ID="4" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${name}</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
    </ObjectList>
  </SW.Blocks.GlobalDB>
</Document>`;
}

const GJS_SENSORS = [
  { tag: 'B1F_FIT10601', io: 'B1F_FIT10601_PV', min: 0.0, max: 40.0, hha: 36.0, ha: 32.0, la: 4.0, lla: 1.5, comment: 'PCW Supply Flow Meter FIT-10601 (m3/h)' },
  { tag: 'B1F_TT10601',  io: 'B1F_TT10601_PV',  min: 0.0, max: 60.0, hha: 38.0, ha: 34.0, la: 14.0, lla: 10.0, comment: 'PCW Return Header Temp TT-10601 (degC)' },
  { tag: 'B1F_PIT10601', io: 'B1F_PIT10601_PV', min: 0.0, max: 10.0, hha: 4.5,  ha: 3.5,  la: 1.5, lla: 0.8, comment: 'PCW Suction Header Pressure PIT-10601 (bar)' },
  { tag: 'B1F_TT10602',  io: 'B1F_TT10602_PV',  min: 0.0, max: 60.0, hha: 30.0, ha: 25.0, la: 10.0, lla: 8.0, comment: 'PCW PHE Outlet Supply Temp TT-10602 (degC)' },
  { tag: 'B1F_DPT10601', io: 'B1F_DPT10601_PV', min: 0.0, max: 6.0,  hha: 5.6,  ha: 5.2,  la: 1.5, lla: 0.8, comment: 'PCW Diff Pressure DPT-10601 (bar, SP 4.5)' },
  { tag: 'B1F_PIT11003', io: 'B1F_PIT11003_PV', min: -2500.0, max: 0.0, hha: -100.0, ha: -250.0, la: -1600.0, lla: -2000.0, comment: 'GEX Duct Static Pressure PIT-11003 (Pa)' },
];

const analogMembers = GJS_SENSORS.map(s => `    <Member Name="${s.tag}" Datatype="&quot;Sensor&quot;" Remanence="NonRetain" Accessibility="Public">
      <AttributeList>
        <BooleanAttribute Name="ExternalAccessible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalVisible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalWritable" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="SetPoint" SystemDefined="true">false</BooleanAttribute>
      </AttributeList>
      <Comment><MultiLanguageText Lang="en-US">${s.comment}</MultiLanguageText></Comment>
      <Sections>
        <Section Name="None">
          <Member Name="HHA_EN" Datatype="Bool"><StartValue>true</StartValue></Member>
          <Member Name="HA_EN" Datatype="Bool"><StartValue>true</StartValue></Member>
          <Member Name="LA_EN" Datatype="Bool"><StartValue>true</StartValue></Member>
          <Member Name="LLA_EN" Datatype="Bool"><StartValue>true</StartValue></Member>
          <Member Name="HHA" Datatype="Bool" />
          <Member Name="HA" Datatype="Bool" />
          <Member Name="LA" Datatype="Bool" />
          <Member Name="LLA" Datatype="Bool" />
          <Member Name="Faulted" Datatype="Bool" />
          <Member Name="HHA_SP" Datatype="Real"><StartValue>${s.hha.toFixed(1)}</StartValue></Member>
          <Member Name="HA_SP" Datatype="Real"><StartValue>${s.ha.toFixed(1)}</StartValue></Member>
          <Member Name="LA_SP" Datatype="Real"><StartValue>${s.la.toFixed(1)}</StartValue></Member>
          <Member Name="LLA_SP" Datatype="Real"><StartValue>${s.lla.toFixed(1)}</StartValue></Member>
          <Member Name="PV" Datatype="Real" />
        </Section>
      </Sections>
    </Member>`).join('\n');

writeXml('DB_Global/AnalogDB.xml', makeGlobalDb('AnalogDB', 1, analogMembers));

function makeControlMember(name, comment) {
  return `    <Member Name="${name}" Datatype="&quot;Control&quot;" Remanence="NonRetain" Accessibility="Public">
      <AttributeList>
        <BooleanAttribute Name="ExternalAccessible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalVisible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalWritable" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="SetPoint" SystemDefined="true">false</BooleanAttribute>
      </AttributeList>
      <Comment><MultiLanguageText Lang="en-US">${comment}</MultiLanguageText></Comment>
    </Member>`;
}
writeXml(
  'DB_Global/ControlDB.xml',
  makeGlobalDb('ControlDB', 2, [
    makeControlMember('PCW', 'Floor 1 PCW Sequence Control'),
    makeControlMember('EXH', 'Floor 1 GEX Exhaust Sequence Control'),
  ].join('\n'))
);

function makeRuntimeMember(name, comment) {
  return `    <Member Name="${name}" Datatype="&quot;RunTime&quot;" Remanence="Retain" Accessibility="Public">
      <AttributeList>
        <BooleanAttribute Name="ExternalAccessible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalVisible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalWritable" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="SetPoint" SystemDefined="true">false</BooleanAttribute>
      </AttributeList>
      <Comment><MultiLanguageText Lang="en-US">${comment}</MultiLanguageText></Comment>
    </Member>`;
}
writeXml(
  'DB_Global/MachineDB.xml',
  makeGlobalDb('MachineDB', 3, [
    makeRuntimeMember('B1F_P601', 'PCW Pump P-601 RunHours'),
    makeRuntimeMember('B1F_FA11002A', 'GEX Fan FA-11002A RunHours'),
  ].join('\n'))
);

const spMember = `    <Member Name="PID" Datatype="Array[1..10] of Real" Remanence="Retain" Accessibility="Public">
      <AttributeList>
        <BooleanAttribute Name="ExternalAccessible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalVisible" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="ExternalWritable" SystemDefined="true">true</BooleanAttribute>
        <BooleanAttribute Name="SetPoint" SystemDefined="true">false</BooleanAttribute>
      </AttributeList>
      <Subelement Path="1"><Comment><MultiLanguageText Lang="en-US">B1F_P601_PID (DPT10601)</MultiLanguageText></Comment><StartValue>4.5</StartValue></Subelement>
      <Subelement Path="2"><Comment><MultiLanguageText Lang="en-US">B1F_TCV10602_PID (TT10602)</MultiLanguageText></Comment><StartValue>13.0</StartValue></Subelement>
      <Subelement Path="3"><Comment><MultiLanguageText Lang="en-US">B1F_FA11002A_PID (PIT11003)</MultiLanguageText></Comment><StartValue>-800.0</StartValue></Subelement>
    </Member>`;
writeXml('DB_Global/SetPoint.xml', makeGlobalDb('SetPoint', 4, spMember));

const diagXml = fs
  .readFileSync(path.join(REF_DUMP, 'DB_Global__Diagnostic.xml'), 'utf8')
  .replace(/^\s*<DBAccessibleFromWebserver>.*<\/DBAccessibleFromWebserver>\r?\n/m, '');
writeXml('DB_Global/Diagnostic.xml', diagXml);

// ---------------------------------------------------------------------------
// 3. DB_Equipment: 13 Instance DBs (clean minimal InstanceDB XMLs)
// ---------------------------------------------------------------------------
function makeInstanceDb(name, fbName, number) {
  return `${DOC_HEAD}
  <SW.Blocks.InstanceDB ID="0">
    <AttributeList>
      <AutoNumber>true</AutoNumber>
      <DBAccessibleFromOPCUA>true</DBAccessibleFromOPCUA>
      <HeaderAuthor>GJS2501</HeaderAuthor>
      <HeaderFamily>COHR_STD</HeaderFamily>
      <HeaderName />
      <HeaderVersion>1.0</HeaderVersion>
      <InstanceOfName>${fbName}</InstanceOfName>
      <InstanceOfType>FB</InstanceOfType>
      <Name>${name}</Name>
      <Namespace />
      <Number>${number}</Number>
      <ProgrammingLanguage>DB</ProgrammingLanguage>
    </AttributeList>
    <ObjectList>
      <MultilingualText ID="1" CompositionName="Comment"><ObjectList><MultilingualTextItem ID="2" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>Instance DB for ${name} (${fbName})</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
      <MultilingualText ID="3" CompositionName="Title"><ObjectList><MultilingualTextItem ID="4" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${name}</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
    </ObjectList>
  </SW.Blocks.InstanceDB>
</Document>`;
}

const instanceDbs = [
  ['B1F_P601', 'FB_VFDv01', 101],
  ['B1F_FA11002A', 'FB_VFDv01', 102],
  ['B1F_TCV10602', 'FB_CVALv01', 103],
  ['B1F_XV10601', 'FB_XVALv01', 104],
  ['B1F_XV10602', 'FB_XVALv01', 105],
  ['B1F_XV10603', 'FB_XVALv01', 106],
  ['B1F_XV10604', 'FB_XVALv01', 107],
  ['B1F_FIT10601', 'FB_ANALOGv01', 108],
  ['B1F_TT10601', 'FB_ANALOGv01', 109],
  ['B1F_PIT10601', 'FB_ANALOGv01', 110],
  ['B1F_TT10602', 'FB_ANALOGv01', 111],
  ['B1F_DPT10601', 'FB_ANALOGv01', 112],
  ['B1F_PIT11003', 'FB_ANALOGv01', 113],
];
for (const [n, fb, num] of instanceDbs) {
  writeXml(`DB_Equipment/${n}.xml`, makeInstanceDb(n, fb, num));
}

// ---------------------------------------------------------------------------
// 4. Technology Objects: 3 PID_Compact V2.4 (adapted from B51F_P501C_PID.xml)
// ---------------------------------------------------------------------------
const toTemplate = fs
  .readFileSync(path.join(REF_DUMP, 'TO__B51F_P501C_PID.xml'), 'utf8')
  .replace(/^\s*<DBAccessibleFromWebserver>.*<\/DBAccessibleFromWebserver>\r?\n/m, '');

function makePidTo(cfg) {
  let xml = toTemplate;
  xml = xml.replace('<Name>B51F_P501C_PID</Name>', `<Name>${cfg.name}</Name>`);
  xml = xml.replace('<Number>287</Number>', `<Number>${cfg.number}</Number>`);
  xml = xml.replace(
    '<Member Name="Setpoint" Datatype="Real" Remanence="NonRetain" Accessibility="Public">',
    '<Member Name="Setpoint" Datatype="Real" Remanence="NonRetain" Accessibility="Public">'
  );
  // Set StartValue on Setpoint, InvertControl, limits, Gain, Ti, Td
  xml = xml.replace(
    /(<Member Name="Setpoint"[\s\S]*?<\/AttributeList>)(\s*<\/Member>)/,
    `$1\n      <StartValue>${cfg.sp.toFixed(1)}</StartValue>$2`
  );
  xml = xml.replace(
    '<Member Name="InvertControl" Datatype="Bool" />',
    `<Member Name="InvertControl" Datatype="Bool"><StartValue>${cfg.invert ? 'TRUE' : 'FALSE'}</StartValue></Member>`
  );
  xml = xml.replace(
    /<Member Name="InputUpperLimit" Datatype="Real">\s*<StartValue>6\.0<\/StartValue>\s*<\/Member>/,
    `<Member Name="InputUpperLimit" Datatype="Real"><StartValue>${cfg.inMax.toFixed(1)}</StartValue></Member>`
  );
  xml = xml.replace(
    '<Member Name="InputLowerLimit" Datatype="Real" />',
    `<Member Name="InputLowerLimit" Datatype="Real"><StartValue>${cfg.inMin.toFixed(1)}</StartValue></Member>`
  );
  xml = xml.replace(
    /<Member Name="InputUpperWarning" Datatype="Real">\s*<StartValue>6\.0<\/StartValue>\s*<\/Member>/,
    `<Member Name="InputUpperWarning" Datatype="Real"><StartValue>${cfg.inMax.toFixed(1)}</StartValue></Member>`
  );
  xml = xml.replace(
    /<Member Name="InputLowerWarning" Datatype="Real">\s*<StartValue>0\.0<\/StartValue>\s*<\/Member>/,
    `<Member Name="InputLowerWarning" Datatype="Real"><StartValue>${cfg.inMin.toFixed(1)}</StartValue></Member>`
  );
  xml = xml.replace(
    /<Member Name="OutputLowerLimit" Datatype="Real">\s*<StartValue>30\.0<\/StartValue>\s*<\/Member>/,
    `<Member Name="OutputLowerLimit" Datatype="Real"><StartValue>${cfg.outMin.toFixed(1)}</StartValue></Member>`
  );
  xml = xml.replace(
    /<Member Name="SubstituteOutput" Datatype="Real"([\s\S]*?)<StartValue>30\.0<\/StartValue>/,
    `<Member Name="SubstituteOutput" Datatype="Real"$1<StartValue>${cfg.subOut.toFixed(1)}</StartValue>`
  );
  xml = xml.replace(
    /<Member Name="Gain" Datatype="Real">\s*<StartValue>2\.6<\/StartValue>\s*<\/Member>/,
    `<Member Name="Gain" Datatype="Real"><StartValue>${cfg.gain}</StartValue></Member>`
  );
  xml = xml.replace(
    /<Member Name="Ti" Datatype="Real">\s*<StartValue>9\.50006<\/StartValue>\s*<\/Member>/,
    `<Member Name="Ti" Datatype="Real"><StartValue>${cfg.ti}</StartValue></Member>`
  );
  xml = xml.replace(
    /<Member Name="Td" Datatype="Real">\s*<StartValue>0\.9020388<\/StartValue>\s*<\/Member>/,
    `<Member Name="Td" Datatype="Real"><StartValue>${cfg.td}</StartValue></Member>`
  );
  return xml;
}

writeXml('TO/B1F_P601_PID.xml', makePidTo({
  name: 'B1F_P601_PID', number: 201, sp: 2.5, invert: false,
  inMin: 0.0, inMax: 6.0, outMin: 30.0, subOut: 30.0, gain: 2.6, ti: 9.5, td: 0.5
}));
writeXml('TO/B1F_TCV10602_PID.xml', makePidTo({
  name: 'B1F_TCV10602_PID', number: 202, sp: 22.0, invert: true,
  inMin: 0.0, inMax: 50.0, outMin: 0.0, subOut: 50.0, gain: 4.5, ti: 18.0, td: 1.0
}));
writeXml('TO/B1F_FA11002A_PID.xml', makePidTo({
  name: 'B1F_FA11002A_PID', number: 203, sp: -350.0, invert: true,
  inMin: -1000.0, inMax: 1000.0, outMin: 30.0, subOut: 40.0, gain: 0.15, ti: 8.0, td: 0.2
}));

// ---------------------------------------------------------------------------
// Helper to wrap CompileUnits into FC / OB
// ---------------------------------------------------------------------------
function escXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function makeCompileUnit(idCounter, title, comment, lang, flgNetBody) {
  const id0 = hexId(idCounter.v++);
  const id1 = hexId(idCounter.v++);
  const id2 = hexId(idCounter.v++);
  const id3 = hexId(idCounter.v++);
  const id4 = hexId(idCounter.v++);
  return `      <SW.Blocks.CompileUnit ID="${id0}" CompositionName="CompileUnits">
        <AttributeList>
          <NetworkSource><FlgNet xmlns="http://www.siemens.com/automation/Openness/SW/NetworkSource/FlgNet/v4">
${flgNetBody}
</FlgNet></NetworkSource>
          <ProgrammingLanguage>${lang}</ProgrammingLanguage>
        </AttributeList>
        <ObjectList>
          <MultilingualText ID="${id1}" CompositionName="Comment"><ObjectList><MultilingualTextItem ID="${id2}" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${escXml(comment)}</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
          <MultilingualText ID="${id3}" CompositionName="Title"><ObjectList><MultilingualTextItem ID="${id4}" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${escXml(title)}</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
        </ObjectList>
      </SW.Blocks.CompileUnit>`;
}

function makeFc(name, number, lang, units) {
  const idCounter = { v: 3 };
  const unitsXml = units.map(u => makeCompileUnit(idCounter, u.title, u.comment || '', u.lang || lang, u.body)).join('\n');
  const t1 = hexId(idCounter.v++);
  const t2 = hexId(idCounter.v++);
  return `${DOC_HEAD}
  <SW.Blocks.FC ID="0">
    <AttributeList>
      <AutoNumber>true</AutoNumber>
      <HeaderAuthor>GJS2501</HeaderAuthor>
      <HeaderFamily>COHR_STD</HeaderFamily>
      <HeaderName />
      <HeaderVersion>1.0</HeaderVersion>
      <Interface><Sections xmlns="http://www.siemens.com/automation/Openness/SW/Interface/v5">
  <Section Name="Input" />
  <Section Name="Output" />
  <Section Name="InOut" />
  <Section Name="Temp" />
  <Section Name="Constant" />
  <Section Name="Return">
    <Member Name="Ret_Val" Datatype="Void" Accessibility="Public" />
  </Section>
</Sections></Interface>
      <IsIECCheckEnabled>false</IsIECCheckEnabled>
      <MemoryLayout>Optimized</MemoryLayout>
      <Name>${name}</Name>
      <Namespace />
      <Number>${number}</Number>
      <ProgrammingLanguage>${lang}</ProgrammingLanguage>
      <SetENOAutomatically>false</SetENOAutomatically>
    </AttributeList>
    <ObjectList>
      <MultilingualText ID="1" CompositionName="Comment"><ObjectList><MultilingualTextItem ID="2" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${name} Sequence Logic</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
${unitsXml}
      <MultilingualText ID="${t1}" CompositionName="Title"><ObjectList><MultilingualTextItem ID="${t2}" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${name}</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
    </ObjectList>
  </SW.Blocks.FC>
</Document>`;
}

function makeOb(name, number, secondaryType, lang, tempMembersXml, units) {
  const idCounter = { v: 3 };
  const unitsXml = units.map(u => makeCompileUnit(idCounter, u.title, u.comment || '', u.lang || lang, u.body)).join('\n');
  const t1 = hexId(idCounter.v++);
  const t2 = hexId(idCounter.v++);

  let inputSec = '';
  if (secondaryType === 'ProgramCycle') {
    inputSec = `  <Section Name="Input">
    <Member Name="Initial_Call" Datatype="Bool" Accessibility="Public" Informative="true"><Comment><MultiLanguageText Lang="en-US">Initial call of this OB</MultiLanguageText></Comment></Member>
    <Member Name="Remanence" Datatype="Bool" Accessibility="Public" Informative="true"><Comment><MultiLanguageText Lang="en-US">=True, if remanent data are available</MultiLanguageText></Comment></Member>
  </Section>`;
  } else if (secondaryType === 'CyclicInterrupt') {
    inputSec = `  <Section Name="Input">
    <Member Name="Initial_Call" Datatype="Bool" Accessibility="Public" Informative="true"><Comment><MultiLanguageText Lang="en-US">Initial call of this OB</MultiLanguageText></Comment></Member>
    <Member Name="Event_Count" Datatype="Int" Accessibility="Public" Informative="true"><Comment><MultiLanguageText Lang="en-US">Events discarded</MultiLanguageText></Comment></Member>
  </Section>`;
  } else if (secondaryType === 'Startup') {
    inputSec = `  <Section Name="Input">
    <Member Name="LostRetentive" Datatype="Bool" Accessibility="Public" Informative="true"><Comment><MultiLanguageText Lang="en-US">True if retentive data are lost</MultiLanguageText></Comment></Member>
    <Member Name="LostRTC" Datatype="Bool" Accessibility="Public" Informative="true"><Comment><MultiLanguageText Lang="en-US">True if date and time are lost</MultiLanguageText></Comment></Member>
  </Section>`;
  }

  return `${DOC_HEAD}
  <SW.Blocks.OB ID="0">
    <AttributeList>
      <AutoNumber>true</AutoNumber>
      <HeaderAuthor>GJS2501</HeaderAuthor>
      <HeaderFamily>COHR_STD</HeaderFamily>
      <HeaderName />
      <HeaderVersion>1.0</HeaderVersion>
      <Interface><Sections xmlns="http://www.siemens.com/automation/Openness/SW/Interface/v5">
${inputSec}
  <Section Name="Temp">${tempMembersXml ? '\n' + tempMembersXml + '\n  ' : ''}</Section>
  <Section Name="Constant" />
</Sections></Interface>
      <IsIECCheckEnabled>false</IsIECCheckEnabled>
      <MemoryLayout>Optimized</MemoryLayout>
      <Name>${name}</Name>
      <Namespace />
      <Number>${number}</Number>
      <ProgrammingLanguage>${lang}</ProgrammingLanguage>
      <SecondaryType>${secondaryType}</SecondaryType>
      <SetENOAutomatically>false</SetENOAutomatically>
    </AttributeList>
    <ObjectList>
      <MultilingualText ID="1" CompositionName="Comment"><ObjectList><MultilingualTextItem ID="2" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${name} (${secondaryType})</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
${unitsXml}
      <MultilingualText ID="${t1}" CompositionName="Title"><ObjectList><MultilingualTextItem ID="${t2}" CompositionName="Items"><AttributeList><Culture>en-US</Culture><Text>${name}</Text></AttributeList></MultilingualTextItem></ObjectList></MultilingualText>
    </ObjectList>
  </SW.Blocks.OB>
</Document>`;
}

// ---------------------------------------------------------------------------
// 5. 2_Sequence: FC_PCW (LAD) & FC_EXH (LAD)
// ---------------------------------------------------------------------------
const fcExhUnits = [
  {
    title: 'B1F_FA11002A Auto Start Sequence',
    comment: 'Exact COHR2401 FC_EXH pattern: AUTO mode commands A_Start on exhaust fan FA-11002A',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="B1F_FA11002A" /><Component Name="Mode" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="B1F_FA11002A" /><Component Name="A_Start" /></Symbol></Access>
    <Part Name="Contact" UId="23" />
    <Part Name="Coil" UId="24" />
  </Parts>
  <Wires>
    <Wire UId="25"><Powerrail /><NameCon UId="23" Name="in" /></Wire>
    <Wire UId="26"><IdentCon UId="21" /><NameCon UId="23" Name="operand" /></Wire>
    <Wire UId="27"><NameCon UId="23" Name="out" /><NameCon UId="24" Name="in" /></Wire>
    <Wire UId="28"><IdentCon UId="22" /><NameCon UId="24" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'EXH System Running Status -> ControlDB.EXH',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="B1F_FA11002A_RUN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="ControlDB" /><Component Name="EXH" /><Component Name="StepControl" /><Component Name="Step1_DN" /></Symbol></Access>
    <Part Name="Contact" UId="23" />
    <Part Name="Coil" UId="24" />
  </Parts>
  <Wires>
    <Wire UId="25"><Powerrail /><NameCon UId="23" Name="in" /></Wire>
    <Wire UId="26"><IdentCon UId="21" /><NameCon UId="23" Name="operand" /></Wire>
    <Wire UId="27"><NameCon UId="23" Name="out" /><NameCon UId="24" Name="in" /></Wire>
    <Wire UId="28"><IdentCon UId="22" /><NameCon UId="24" Name="operand" /></Wire>
  </Wires>`,
  },
];
writeXml('2_Sequence/FC_EXH.xml', makeFc('FC_EXH', 31, 'LAD', fcExhUnits));

const fcPcwUnits = [
  {
    title: 'PCW Pump P-601 Auto Start Sequence',
    comment: 'Start P-601 automatically when pump is in AUTO mode (matching COHR2401 B5 FC_PCW)',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="B1F_P601" /><Component Name="Mode" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="B1F_P601" /><Component Name="A_Start" /></Symbol></Access>
    <Part Name="Contact" UId="23" />
    <Part Name="Coil" UId="24" />
  </Parts>
  <Wires>
    <Wire UId="25"><Powerrail /><NameCon UId="23" Name="in" /></Wire>
    <Wire UId="26"><IdentCon UId="21" /><NameCon UId="23" Name="operand" /></Wire>
    <Wire UId="27"><NameCon UId="23" Name="out" /><NameCon UId="24" Name="in" /></Wire>
    <Wire UId="28"><IdentCon UId="22" /><NameCon UId="24" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'PCW Drain Relief XV-10601 Auto Open (I-10603: PIT-10601 > 3.5 bar)',
    comment: 'Open drain relief valve XV-10601 to manhole if PCW suction pressure PIT-10601 exceeds 3.5 bar',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AnalogDB" /><Component Name="B1F_PIT10601" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="22"><Constant><ConstantType>Real</ConstantType><ConstantValue>3.5</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="B1F_XV10601" /><Component Name="A_Open" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_XV10601" /><Component Name="A_Close" /></Symbol></Access>
    <Part Name="Gt" UId="25"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue></Part>
    <Part Name="SCoil" UId="26" />
    <Part Name="RCoil" UId="27" />
  </Parts>
  <Wires>
    <Wire UId="28"><Powerrail /><NameCon UId="25" Name="pre" /></Wire>
    <Wire UId="29"><IdentCon UId="21" /><NameCon UId="25" Name="in1" /></Wire>
    <Wire UId="30"><IdentCon UId="22" /><NameCon UId="25" Name="in2" /></Wire>
    <Wire UId="31"><NameCon UId="25" Name="out" /><NameCon UId="26" Name="in" /><NameCon UId="27" Name="in" /></Wire>
    <Wire UId="32"><IdentCon UId="23" /><NameCon UId="26" Name="operand" /></Wire>
    <Wire UId="33"><IdentCon UId="24" /><NameCon UId="27" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'PCW Drain Relief XV-10601 Auto Close (PIT-10601 < 2.8 bar)',
    comment: 'Close drain relief valve XV-10601 when PCW suction pressure returns below 2.8 bar',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AnalogDB" /><Component Name="B1F_PIT10601" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="22"><Constant><ConstantType>Real</ConstantType><ConstantValue>2.8</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="B1F_XV10601" /><Component Name="A_Open" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_XV10601" /><Component Name="A_Close" /></Symbol></Access>
    <Part Name="Lt" UId="25"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue></Part>
    <Part Name="RCoil" UId="26" />
    <Part Name="SCoil" UId="27" />
  </Parts>
  <Wires>
    <Wire UId="28"><Powerrail /><NameCon UId="25" Name="pre" /></Wire>
    <Wire UId="29"><IdentCon UId="21" /><NameCon UId="25" Name="in1" /></Wire>
    <Wire UId="30"><IdentCon UId="22" /><NameCon UId="25" Name="in2" /></Wire>
    <Wire UId="31"><NameCon UId="25" Name="out" /><NameCon UId="26" Name="in" /><NameCon UId="27" Name="in" /></Wire>
    <Wire UId="32"><IdentCon UId="23" /><NameCon UId="26" Name="operand" /></Wire>
    <Wire UId="33"><IdentCon UId="24" /><NameCon UId="27" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'PCW RO Makeup XV-10602 Auto Open (I-10602: PIT-10601 < 1.5 bar)',
    comment: 'Open RO makeup water valve XV-10602 from DI Room if PCW suction pressure drops below 1.5 bar',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AnalogDB" /><Component Name="B1F_PIT10601" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="22"><Constant><ConstantType>Real</ConstantType><ConstantValue>1.5</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="B1F_XV10602" /><Component Name="A_Open" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_XV10602" /><Component Name="A_Close" /></Symbol></Access>
    <Part Name="Lt" UId="25"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue></Part>
    <Part Name="SCoil" UId="26" />
    <Part Name="RCoil" UId="27" />
  </Parts>
  <Wires>
    <Wire UId="28"><Powerrail /><NameCon UId="25" Name="pre" /></Wire>
    <Wire UId="29"><IdentCon UId="21" /><NameCon UId="25" Name="in1" /></Wire>
    <Wire UId="30"><IdentCon UId="22" /><NameCon UId="25" Name="in2" /></Wire>
    <Wire UId="31"><NameCon UId="25" Name="out" /><NameCon UId="26" Name="in" /><NameCon UId="27" Name="in" /></Wire>
    <Wire UId="32"><IdentCon UId="23" /><NameCon UId="26" Name="operand" /></Wire>
    <Wire UId="33"><IdentCon UId="24" /><NameCon UId="27" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'PCW RO Makeup XV-10602 Auto Close (PIT-10601 > 2.2 bar)',
    comment: 'Close RO makeup water valve XV-10602 once PCW suction pressure recovers above 2.2 bar',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AnalogDB" /><Component Name="B1F_PIT10601" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="22"><Constant><ConstantType>Real</ConstantType><ConstantValue>2.2</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="B1F_XV10602" /><Component Name="A_Open" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_XV10602" /><Component Name="A_Close" /></Symbol></Access>
    <Part Name="Gt" UId="25"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue></Part>
    <Part Name="RCoil" UId="26" />
    <Part Name="SCoil" UId="27" />
  </Parts>
  <Wires>
    <Wire UId="28"><Powerrail /><NameCon UId="25" Name="pre" /></Wire>
    <Wire UId="29"><IdentCon UId="21" /><NameCon UId="25" Name="in1" /></Wire>
    <Wire UId="30"><IdentCon UId="22" /><NameCon UId="25" Name="in2" /></Wire>
    <Wire UId="31"><NameCon UId="25" Name="out" /><NameCon UId="26" Name="in" /><NameCon UId="27" Name="in" /></Wire>
    <Wire UId="32"><IdentCon UId="23" /><NameCon UId="26" Name="operand" /></Wire>
    <Wire UId="33"><IdentCon UId="24" /><NameCon UId="27" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'PCW Min-Flow Bypass XV-10603 Auto Open (I-10604: FIT-10601 < 4.0 m3/h)',
    comment: 'Open supply-to-return bypass valve XV-10603 when P-601 is running and flow drops below 4.0 m3/h',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="B1F_P601_RUN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="AnalogDB" /><Component Name="B1F_FIT10601" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="23"><Constant><ConstantType>Real</ConstantType><ConstantValue>4.0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_XV10603" /><Component Name="A_Open" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="25"><Symbol><Component Name="B1F_XV10603" /><Component Name="A_Close" /></Symbol></Access>
    <Part Name="Contact" UId="26" />
    <Part Name="Lt" UId="27"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue></Part>
    <Part Name="SCoil" UId="28" />
    <Part Name="RCoil" UId="29" />
  </Parts>
  <Wires>
    <Wire UId="30"><Powerrail /><NameCon UId="26" Name="in" /></Wire>
    <Wire UId="31"><IdentCon UId="21" /><NameCon UId="26" Name="operand" /></Wire>
    <Wire UId="32"><NameCon UId="26" Name="out" /><NameCon UId="27" Name="pre" /></Wire>
    <Wire UId="33"><IdentCon UId="22" /><NameCon UId="27" Name="in1" /></Wire>
    <Wire UId="34"><IdentCon UId="23" /><NameCon UId="27" Name="in2" /></Wire>
    <Wire UId="35"><NameCon UId="27" Name="out" /><NameCon UId="28" Name="in" /><NameCon UId="29" Name="in" /></Wire>
    <Wire UId="36"><IdentCon UId="24" /><NameCon UId="28" Name="operand" /></Wire>
    <Wire UId="37"><IdentCon UId="25" /><NameCon UId="29" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'PCW Min-Flow Bypass XV-10603 Auto Close (FIT-10601 > 8.0 m3/h)',
    comment: 'Close supply-to-return bypass valve XV-10603 once flow exceeds 8.0 m3/h',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AnalogDB" /><Component Name="B1F_FIT10601" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="22"><Constant><ConstantType>Real</ConstantType><ConstantValue>8.0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="B1F_XV10603" /><Component Name="A_Open" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_XV10603" /><Component Name="A_Close" /></Symbol></Access>
    <Part Name="Gt" UId="25"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue></Part>
    <Part Name="RCoil" UId="26" />
    <Part Name="SCoil" UId="27" />
  </Parts>
  <Wires>
    <Wire UId="28"><Powerrail /><NameCon UId="25" Name="pre" /></Wire>
    <Wire UId="29"><IdentCon UId="21" /><NameCon UId="25" Name="in1" /></Wire>
    <Wire UId="30"><IdentCon UId="22" /><NameCon UId="25" Name="in2" /></Wire>
    <Wire UId="31"><NameCon UId="25" Name="out" /><NameCon UId="26" Name="in" /><NameCon UId="27" Name="in" /></Wire>
    <Wire UId="32"><IdentCon UId="23" /><NameCon UId="26" Name="operand" /></Wire>
    <Wire UId="33"><IdentCon UId="24" /><NameCon UId="27" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'PCW System Running Status -> ControlDB.PCW',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="B1F_P601_RUN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="ControlDB" /><Component Name="PCW" /><Component Name="StepControl" /><Component Name="Step1_DN" /></Symbol></Access>
    <Part Name="Contact" UId="23" />
    <Part Name="Coil" UId="24" />
  </Parts>
  <Wires>
    <Wire UId="25"><Powerrail /><NameCon UId="23" Name="in" /></Wire>
    <Wire UId="26"><IdentCon UId="21" /><NameCon UId="23" Name="operand" /></Wire>
    <Wire UId="27"><NameCon UId="23" Name="out" /><NameCon UId="24" Name="in" /></Wire>
    <Wire UId="28"><IdentCon UId="22" /><NameCon UId="24" Name="operand" /></Wire>
  </Wires>`,
  },
];
writeXml('2_Sequence/FC_PCW.xml', makeFc('FC_PCW', 30, 'LAD', fcPcwUnits));

// ---------------------------------------------------------------------------
// 6. 1_OB Call: Main [OB1], PID [OB30], SENSORS [OB31], MOTORS [OB32],
//               XVAL [OB33], CVAL [OB124], Initilize [OB100], Miscellaneous [OB123]
// ---------------------------------------------------------------------------

// 6a. Main [OB1] (LAD)
const mainUnits = [
  {
    title: 'FC_PCW',
    comment: 'Call Floor 1 PCW Sequence',
    body: `  <Parts>
    <Call UId="21"><CallInfo Name="FC_PCW" BlockType="FC" /></Call>
  </Parts>
  <Wires>
    <Wire UId="22"><Powerrail /><NameCon UId="21" Name="en" /></Wire>
  </Wires>`,
  },
  {
    title: 'FC_EXH',
    comment: 'Call Floor 1 EXH/GEX Sequence',
    body: `  <Parts>
    <Call UId="21"><CallInfo Name="FC_EXH" BlockType="FC" /></Call>
  </Parts>
  <Wires>
    <Wire UId="22"><Powerrail /><NameCon UId="21" Name="en" /></Wire>
  </Wires>`,
  },
];
writeXml('1_OB Call/Main.xml', makeOb('Main', 1, 'ProgramCycle', 'LAD', '', mainUnits));

// 6b. SENSORS [OB31] (LAD, CyclicInterrupt)
const sensorUnits = GJS_SENSORS.map(s => ({
  title: s.tag,
  comment: s.comment,
  body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="${s.io}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="HHA_EN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="HA_EN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="LA_EN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="25"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="LLA_EN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="26"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="HHA_SP" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="27"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="HA_SP" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="28"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="LA_SP" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="29"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="LLA_SP" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="30"><Constant><ConstantType>Real</ConstantType><ConstantValue>${s.max.toFixed(1)}</ConstantValue></Constant></Access>
    <Access Scope="LiteralConstant" UId="31"><Constant><ConstantType>Real</ConstantType><ConstantValue>${s.min.toFixed(1)}</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="32"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="33"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="HHA" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="34"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="HA" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="35"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="LA" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="36"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="LLA" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="37"><Symbol><Component Name="AnalogDB" /><Component Name="${s.tag}" /><Component Name="Faulted" /></Symbol></Access>
    <Call UId="38">
      <CallInfo Name="FB_ANALOGv01" BlockType="FB">
        <Instance Scope="GlobalVariable" UId="39"><Component Name="${s.tag}" /></Instance>
        <Parameter Name="PVFB" Section="Input" Type="Int" />
        <Parameter Name="HHA_EN" Section="Input" Type="Bool" />
        <Parameter Name="HA_EN" Section="Input" Type="Bool" />
        <Parameter Name="LA_EN" Section="Input" Type="Bool" />
        <Parameter Name="LLA_EN" Section="Input" Type="Bool" />
        <Parameter Name="HHA_SP" Section="Input" Type="Real" />
        <Parameter Name="HA_SP" Section="Input" Type="Real" />
        <Parameter Name="LA_SP" Section="Input" Type="Real" />
        <Parameter Name="LLA_SP" Section="Input" Type="Real" />
        <Parameter Name="MaxReal" Section="Input" Type="Real" />
        <Parameter Name="MinReal" Section="Input" Type="Real" />
        <Parameter Name="MaxRaw" Section="Input" Type="Int" />
        <Parameter Name="MinRaw" Section="Input" Type="Int" />
        <Parameter Name="PV" Section="Output" Type="Real" />
        <Parameter Name="HHA" Section="Output" Type="Bool" />
        <Parameter Name="HA" Section="Output" Type="Bool" />
        <Parameter Name="LA" Section="Output" Type="Bool" />
        <Parameter Name="LLA" Section="Output" Type="Bool" />
        <Parameter Name="Faulted" Section="Output" Type="Bool" />
      </CallInfo>
    </Call>
  </Parts>
  <Wires>
    <Wire UId="42"><Powerrail /><NameCon UId="38" Name="en" /></Wire>
    <Wire UId="43"><IdentCon UId="21" /><NameCon UId="38" Name="PVFB" /></Wire>
    <Wire UId="44"><IdentCon UId="22" /><NameCon UId="38" Name="HHA_EN" /></Wire>
    <Wire UId="45"><IdentCon UId="23" /><NameCon UId="38" Name="HA_EN" /></Wire>
    <Wire UId="46"><IdentCon UId="24" /><NameCon UId="38" Name="LA_EN" /></Wire>
    <Wire UId="47"><IdentCon UId="25" /><NameCon UId="38" Name="LLA_EN" /></Wire>
    <Wire UId="48"><IdentCon UId="26" /><NameCon UId="38" Name="HHA_SP" /></Wire>
    <Wire UId="49"><IdentCon UId="27" /><NameCon UId="38" Name="HA_SP" /></Wire>
    <Wire UId="50"><IdentCon UId="28" /><NameCon UId="38" Name="LA_SP" /></Wire>
    <Wire UId="51"><IdentCon UId="29" /><NameCon UId="38" Name="LLA_SP" /></Wire>
    <Wire UId="52"><IdentCon UId="30" /><NameCon UId="38" Name="MaxReal" /></Wire>
    <Wire UId="53"><IdentCon UId="31" /><NameCon UId="38" Name="MinReal" /></Wire>
    <Wire UId="54"><OpenCon UId="40" /><NameCon UId="38" Name="MaxRaw" /></Wire>
    <Wire UId="55"><OpenCon UId="41" /><NameCon UId="38" Name="MinRaw" /></Wire>
    <Wire UId="56"><NameCon UId="38" Name="PV" /><IdentCon UId="32" /></Wire>
    <Wire UId="57"><NameCon UId="38" Name="HHA" /><IdentCon UId="33" /></Wire>
    <Wire UId="58"><NameCon UId="38" Name="HA" /><IdentCon UId="34" /></Wire>
    <Wire UId="59"><NameCon UId="38" Name="LA" /><IdentCon UId="35" /></Wire>
    <Wire UId="60"><NameCon UId="38" Name="LLA" /><IdentCon UId="36" /></Wire>
    <Wire UId="61"><NameCon UId="38" Name="Faulted" /><IdentCon UId="37" /></Wire>
  </Wires>`,
}));
writeXml('1_OB Call/SENSORS.xml', makeOb('SENSORS', 31, 'CyclicInterrupt', 'LAD', '', sensorUnits));

// 6c. MOTORS [OB32] (FBD, CyclicInterrupt) — exact COHR2401 FB_VFDv01 + 1-coil SR latch
function makeMotorUnits(m) {
  return [
    {
      title: `${m.tag} VFD (${m.desc})`,
      lang: 'FBD',
      body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="${m.rem}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="25"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="26"><Symbol><Component Name="${m.run}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="27"><Symbol><Component Name="${m.flt}" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="28"><Constant><ConstantType>DInt</ConstantType><ConstantValue>40</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="29"><Symbol><Component Name="Clock_1Hz" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="30"><Symbol><Component Name="MachineDB" /><Component Name="${m.tag}" /><Component Name="RunHours" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="31"><Symbol><Component Name="MachineDB" /><Component Name="${m.tag}" /><Component Name="Seconds" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="32"><Symbol><Component Name="MachineDB" /><Component Name="${m.tag}" /><Component Name="Minutes" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="33"><Symbol><Component Name="${m.sttPul}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="34"><Symbol><Component Name="${m.stpPul}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="35"><Symbol><Component Name="${m.freqSp}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="100"><Symbol><Component Name="${m.freqFb}" /></Symbol></Access>
    <Call UId="36">
      <CallInfo Name="FB_VFDv01" BlockType="FB">
        <Instance Scope="GlobalVariable" UId="37"><Component Name="${m.tag}" /></Instance>
        <Parameter Name="Enable" Section="Input" Type="Bool" />
        <Parameter Name="Local" Section="Input" Type="Bool" />
        <Parameter Name="Mode" Section="Input" Type="Bool" />
        <Parameter Name="A_Start" Section="Input" Type="Bool" />
        <Parameter Name="A_Stop" Section="Input" Type="Bool" />
        <Parameter Name="M_Start" Section="Input" Type="Bool" />
        <Parameter Name="M_Stop" Section="Input" Type="Bool" />
        <Parameter Name="A_SP" Section="Input" Type="Real" />
        <Parameter Name="M_SP" Section="Input" Type="Real" />
        <Parameter Name="Interlock" Section="Input" Type="Bool" />
        <Parameter Name="STT_Perm" Section="Input" Type="Bool" />
        <Parameter Name="STP_Perm" Section="Input" Type="Bool" />
        <Parameter Name="PV_Mode" Section="Input" Type="Bool" />
        <Parameter Name="PVFB" Section="Input" Type="Int" />
        <Parameter Name="RunFB" Section="Input" Type="Bool" />
        <Parameter Name="HW_Fault" Section="Input" Type="Bool" />
        <Parameter Name="ClearFault" Section="Input" Type="Bool" />
        <Parameter Name="FaultTimer" Section="Input" Type="DInt" />
        <Parameter Name="Clock1s" Section="Input" Type="Bool" />
        <Parameter Name="StartCMD" Section="Output" Type="Bool" />
        <Parameter Name="StopCMD" Section="Output" Type="Bool" />
        <Parameter Name="Status" Section="Output" Type="Int" />
        <Parameter Name="CV" Section="Output" Type="Int" />
        <Parameter Name="PV" Section="Output" Type="Real" />
        <Parameter Name="SP" Section="Output" Type="Real" />
        <Parameter Name="Faulted" Section="Output" Type="Bool" />
        <Parameter Name="Elapsed" Section="Output" Type="DInt" />
        <Parameter Name="ClearFaultCMD" Section="InOut" Type="Bool" />
        <Parameter Name="Comm_FLT" Section="InOut" Type="Bool" />
        <Parameter Name="MaxReal" Section="InOut" Type="Real" />
        <Parameter Name="MinReal" Section="InOut" Type="Real" />
        <Parameter Name="MinRaw" Section="InOut" Type="Int" />
        <Parameter Name="MaxRaw" Section="InOut" Type="Int" />
        <Parameter Name="RunHours" Section="InOut" Type="DInt" />
        <Parameter Name="Seconds" Section="InOut" Type="Int" />
        <Parameter Name="Minutes" Section="InOut" Type="Int" />
      </CallInfo>
    </Call>
  </Parts>
  <Wires>
    <Wire UId="60"><IdentCon UId="21" /><NameCon UId="36" Name="en" /></Wire>
    <Wire UId="61"><IdentCon UId="22" /><NameCon UId="36" Name="Enable" /></Wire>
    <Wire UId="62"><IdentCon UId="23" /><NameCon UId="36" Name="Local" /></Wire>
    <Wire UId="63"><OpenCon UId="38" /><NameCon UId="36" Name="Mode" /></Wire>
    <Wire UId="64"><OpenCon UId="39" /><NameCon UId="36" Name="A_Start" /></Wire>
    <Wire UId="65"><OpenCon UId="40" /><NameCon UId="36" Name="A_Stop" /></Wire>
    <Wire UId="66"><OpenCon UId="41" /><NameCon UId="36" Name="M_Start" /></Wire>
    <Wire UId="67"><OpenCon UId="42" /><NameCon UId="36" Name="M_Stop" /></Wire>
    <Wire UId="68"><OpenCon UId="43" /><NameCon UId="36" Name="A_SP" /></Wire>
    <Wire UId="69"><OpenCon UId="44" /><NameCon UId="36" Name="M_SP" /></Wire>
    <Wire UId="70"><OpenCon UId="45" /><NameCon UId="36" Name="Interlock" /></Wire>
    <Wire UId="71"><IdentCon UId="24" /><NameCon UId="36" Name="STT_Perm" /></Wire>
    <Wire UId="72"><IdentCon UId="25" /><NameCon UId="36" Name="STP_Perm" /></Wire>
    <Wire UId="73"><OpenCon UId="46" /><NameCon UId="36" Name="PV_Mode" /></Wire>
    <Wire UId="74"><IdentCon UId="100" /><NameCon UId="36" Name="PVFB" /></Wire>
    <Wire UId="75"><IdentCon UId="26" /><NameCon UId="36" Name="RunFB" /></Wire>
    <Wire UId="76"><IdentCon UId="27" /><NameCon UId="36" Name="HW_Fault" /></Wire>
    <Wire UId="77"><OpenCon UId="48" /><NameCon UId="36" Name="ClearFault" /></Wire>
    <Wire UId="78"><IdentCon UId="28" /><NameCon UId="36" Name="FaultTimer" /></Wire>
    <Wire UId="79"><IdentCon UId="29" /><NameCon UId="36" Name="Clock1s" /></Wire>
    <Wire UId="80"><OpenCon UId="49" /><NameCon UId="36" Name="ClearFaultCMD" /></Wire>
    <Wire UId="81"><OpenCon UId="50" /><NameCon UId="36" Name="Comm_FLT" /></Wire>
    <Wire UId="82"><OpenCon UId="51" /><NameCon UId="36" Name="MaxReal" /></Wire>
    <Wire UId="83"><OpenCon UId="52" /><NameCon UId="36" Name="MinReal" /></Wire>
    <Wire UId="84"><OpenCon UId="53" /><NameCon UId="36" Name="MinRaw" /></Wire>
    <Wire UId="85"><OpenCon UId="54" /><NameCon UId="36" Name="MaxRaw" /></Wire>
    <Wire UId="86"><IdentCon UId="30" /><NameCon UId="36" Name="RunHours" /></Wire>
    <Wire UId="87"><IdentCon UId="31" /><NameCon UId="36" Name="Seconds" /></Wire>
    <Wire UId="88"><IdentCon UId="32" /><NameCon UId="36" Name="Minutes" /></Wire>
    <Wire UId="89"><NameCon UId="36" Name="StartCMD" /><IdentCon UId="33" /></Wire>
    <Wire UId="90"><NameCon UId="36" Name="StopCMD" /><IdentCon UId="34" /></Wire>
    <Wire UId="91"><NameCon UId="36" Name="Status" /><OpenCon UId="55" /></Wire>
    <Wire UId="92"><NameCon UId="36" Name="CV" /><IdentCon UId="35" /></Wire>
    <Wire UId="93"><NameCon UId="36" Name="PV" /><OpenCon UId="56" /></Wire>
    <Wire UId="94"><NameCon UId="36" Name="SP" /><OpenCon UId="57" /></Wire>
    <Wire UId="95"><NameCon UId="36" Name="Faulted" /><OpenCon UId="58" /></Wire>
    <Wire UId="96"><NameCon UId="36" Name="Elapsed" /><OpenCon UId="59" /></Wire>
  </Wires>`,
    },
    {
      title: `${m.tag} 1-Coil Maintained Output Latch (${m.sttStp})`,
      comment: 'Latches FB_VFDv01 StartCMD/StopCMD pulses onto single physical VFD Run/Stop DO coil (Reset dominant)',
      lang: 'FBD',
      body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="${m.sttPul}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="${m.stpPul}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="${m.sttStp}" /></Symbol></Access>
    <Part Name="Sr" UId="24" />
  </Parts>
  <Wires>
    <Wire UId="25"><IdentCon UId="23" /><NameCon UId="24" Name="operand" /></Wire>
    <Wire UId="26"><IdentCon UId="21" /><NameCon UId="24" Name="s" /></Wire>
    <Wire UId="27"><IdentCon UId="22" /><NameCon UId="24" Name="r1" /></Wire>
  </Wires>`,
    },
  ];
}

const motorUnits = [
  ...makeMotorUnits({
    tag: 'B1F_P601', desc: 'PCW Supply Pump P-601',
    rem: 'B1F_P601_REM', run: 'B1F_P601_RUN', flt: 'B1F_P601_FLT',
    freqFb: 'B1F_P601_Freq_FB', freqSp: 'B1F_P601_Freq_SP',
    sttPul: 'B1F_P601_STT_PUL', stpPul: 'B1F_P601_STP_PUL', sttStp: 'B1F_P601_STT_STP',
  }),
  ...makeMotorUnits({
    tag: 'B1F_FA11002A', desc: 'GEX Ceiling Exhaust Fan FA-11002A',
    rem: 'B1F_FA11002A_REM', run: 'B1F_FA11002A_RUN', flt: 'B1F_FA11002A_FLT',
    freqFb: 'B1F_FA11002A_Freq_FB', freqSp: 'B1F_FA11002A_Freq_SP',
    sttPul: 'B1F_FA11002A_STT_PUL', stpPul: 'B1F_FA11002A_STP_PUL', sttStp: 'B1F_FA11002A_STT_STP',
  }),
];
writeXml('1_OB Call/MOTORS.xml', makeOb('MOTORS', 32, 'CyclicInterrupt', 'FBD', '', motorUnits));

// 6d. XVAL [OB33] (LAD, CyclicInterrupt)
const xvals = [
  { tag: 'B1F_XV10601', desc: 'PCW Drain Relief Valve XV-10601 (PIT-10601 High -> Manhole)', manualOnly: false },
  { tag: 'B1F_XV10602', desc: 'PCW RO Makeup Water Valve XV-10602 (PIT-10601 Low <- DI Room)', manualOnly: false },
  { tag: 'B1F_XV10603', desc: 'PCW Supply-Return Min-Flow Bypass Valve XV-10603 (FIT-10601 Low)', manualOnly: false },
  { tag: 'B1F_XV10604', desc: 'PCW Supply-Return Parallel Bypass Valve XV-10604 (Manual Only)', manualOnly: true },
];
const xvalUnits = xvals.map(v => ({
  title: v.tag,
  comment: v.desc,
  body: `  <Parts>
    ${v.manualOnly ? '<Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="AlwaysFALSE" /></Symbol></Access>\n    ' : ''}<Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="${v.tag}_CLS" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="25"><Symbol><Component Name="${v.tag}_OPN" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="26"><Symbol><Component Name="AlwaysFALSE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="27"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="28"><Constant><ConstantType>DInt</ConstantType><ConstantValue>45</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="29"><Symbol><Component Name="${v.tag}_OCMD" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="30"><Symbol><Component Name="${v.tag}_CCMD" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="31"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Call UId="32">
      <CallInfo Name="FB_XVALv01" BlockType="FB">
        <Instance Scope="GlobalVariable" UId="33"><Component Name="${v.tag}" /></Instance>
        <Parameter Name="Enable" Section="Input" Type="Bool" />
        <Parameter Name="Mode" Section="Input" Type="Bool" />
        <Parameter Name="A_Open" Section="Input" Type="Bool" />
        <Parameter Name="A_Close" Section="Input" Type="Bool" />
        <Parameter Name="M_Open" Section="Input" Type="Bool" />
        <Parameter Name="M_Close" Section="Input" Type="Bool" />
        <Parameter Name="CloseFB" Section="Input" Type="Bool" />
        <Parameter Name="OpenFB" Section="Input" Type="Bool" />
        <Parameter Name="Interlock" Section="Input" Type="Bool" />
        <Parameter Name="O_Perm" Section="Input" Type="Bool" />
        <Parameter Name="C_Perm" Section="Input" Type="Bool" />
        <Parameter Name="ClearFault" Section="Input" Type="Bool" />
        <Parameter Name="FaultTimer" Section="Input" Type="DInt" />
        <Parameter Name="OpenCMD" Section="Output" Type="Bool" />
        <Parameter Name="CloseCMD" Section="Output" Type="Bool" />
        <Parameter Name="Faulted" Section="Output" Type="Bool" />
        <Parameter Name="Status" Section="Output" Type="Int" />
        <Parameter Name="Elapsed" Section="Output" Type="DInt" />
        <Parameter Name="ClearFaultCMD" Section="InOut" Type="Bool" />
      </CallInfo>
    </Call>
  </Parts>
  <Wires>
    <Wire UId="44"><Powerrail /><NameCon UId="32" Name="en" /></Wire>
    <Wire UId="48"><IdentCon UId="23" /><NameCon UId="32" Name="Enable" /></Wire>
    <Wire UId="49">${v.manualOnly ? '<IdentCon UId="22" />' : '<OpenCon UId="34" />'}<NameCon UId="32" Name="Mode" /></Wire>
    <Wire UId="50"><OpenCon UId="35" /><NameCon UId="32" Name="A_Open" /></Wire>
    <Wire UId="51"><OpenCon UId="36" /><NameCon UId="32" Name="A_Close" /></Wire>
    <Wire UId="52"><OpenCon UId="37" /><NameCon UId="32" Name="M_Open" /></Wire>
    <Wire UId="53"><OpenCon UId="38" /><NameCon UId="32" Name="M_Close" /></Wire>
    <Wire UId="54"><IdentCon UId="24" /><NameCon UId="32" Name="CloseFB" /></Wire>
    <Wire UId="55"><IdentCon UId="25" /><NameCon UId="32" Name="OpenFB" /></Wire>
    <Wire UId="56"><IdentCon UId="26" /><NameCon UId="32" Name="Interlock" /></Wire>
    <Wire UId="57"><IdentCon UId="27" /><NameCon UId="32" Name="O_Perm" /></Wire>
    <Wire UId="47"><IdentCon UId="31" /><NameCon UId="32" Name="C_Perm" /></Wire>
    <Wire UId="58"><OpenCon UId="39" /><NameCon UId="32" Name="ClearFault" /></Wire>
    <Wire UId="59"><IdentCon UId="28" /><NameCon UId="32" Name="FaultTimer" /></Wire>
    <Wire UId="60"><OpenCon UId="40" /><NameCon UId="32" Name="ClearFaultCMD" /></Wire>
    <Wire UId="61"><NameCon UId="32" Name="OpenCMD" /><IdentCon UId="29" /></Wire>
    <Wire UId="62"><NameCon UId="32" Name="CloseCMD" /><IdentCon UId="30" /></Wire>
    <Wire UId="63"><NameCon UId="32" Name="Faulted" /><OpenCon UId="41" /></Wire>
    <Wire UId="64"><NameCon UId="32" Name="Status" /><OpenCon UId="42" /></Wire>
    <Wire UId="65"><NameCon UId="32" Name="Elapsed" /><OpenCon UId="43" /></Wire>
  </Wires>`,
}));
writeXml('1_OB Call/XVAL.xml', makeOb('XVAL', 33, 'CyclicInterrupt', 'LAD', '', xvalUnits));

// 6e. CVAL [OB124] (LAD, ProgramCycle — S7-1200 has 4 cyclic interrupt slots OB30..OB33)
const cvalUnits = [
  {
    title: 'B1F_TCV10602',
    comment: 'PCW PHE Chilled Water Modulating Control Valve TCV-10602',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="B1F_TCV10602_PV" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="24"><Constant><ConstantType>Int</ConstantType><ConstantValue>27648</ConstantValue></Constant></Access>
    <Access Scope="LiteralConstant" UId="25"><Constant><ConstantType>Int</ConstantType><ConstantValue>0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="26"><Symbol><Component Name="B1F_TCV10602_CV" /></Symbol></Access>
    <Call UId="27">
      <CallInfo Name="FB_CVALv01" BlockType="FB">
        <Instance Scope="GlobalVariable" UId="28"><Component Name="B1F_TCV10602" /></Instance>
        <Parameter Name="Enable" Section="Input" Type="Bool" />
        <Parameter Name="Mode" Section="Input" Type="Bool" />
        <Parameter Name="A_SP" Section="Input" Type="Real" />
        <Parameter Name="M_SP" Section="Input" Type="Real" />
        <Parameter Name="PVFB" Section="Input" Type="Int" />
        <Parameter Name="HW_Fault" Section="Input" Type="Bool" />
        <Parameter Name="Interlock" Section="Input" Type="Bool" />
        <Parameter Name="Permissive" Section="Input" Type="Bool" />
        <Parameter Name="ClearFault" Section="Input" Type="Bool" />
        <Parameter Name="MaxRaw" Section="Input" Type="Int" />
        <Parameter Name="MinRaw" Section="Input" Type="Int" />
        <Parameter Name="Status" Section="Output" Type="Int" />
        <Parameter Name="Faulted" Section="Output" Type="Bool" />
        <Parameter Name="CV" Section="Output" Type="Int" />
        <Parameter Name="PV" Section="Output" Type="Real" />
        <Parameter Name="SP" Section="InOut" Type="Real" />
        <Parameter Name="ClearFaultCMD" Section="InOut" Type="Bool" />
      </CallInfo>
    </Call>
  </Parts>
  <Wires>
    <Wire UId="40"><Powerrail /><NameCon UId="27" Name="en" /></Wire>
    <Wire UId="41"><IdentCon UId="21" /><NameCon UId="27" Name="Enable" /></Wire>
    <Wire UId="42"><OpenCon UId="29" /><NameCon UId="27" Name="Mode" /></Wire>
    <Wire UId="43"><OpenCon UId="30" /><NameCon UId="27" Name="A_SP" /></Wire>
    <Wire UId="44"><OpenCon UId="31" /><NameCon UId="27" Name="M_SP" /></Wire>
    <Wire UId="45"><IdentCon UId="22" /><NameCon UId="27" Name="PVFB" /></Wire>
    <Wire UId="46"><OpenCon UId="32" /><NameCon UId="27" Name="HW_Fault" /></Wire>
    <Wire UId="47"><OpenCon UId="33" /><NameCon UId="27" Name="Interlock" /></Wire>
    <Wire UId="48"><IdentCon UId="23" /><NameCon UId="27" Name="Permissive" /></Wire>
    <Wire UId="49"><OpenCon UId="34" /><NameCon UId="27" Name="ClearFault" /></Wire>
    <Wire UId="50"><IdentCon UId="24" /><NameCon UId="27" Name="MaxRaw" /></Wire>
    <Wire UId="51"><IdentCon UId="25" /><NameCon UId="27" Name="MinRaw" /></Wire>
    <Wire UId="52"><OpenCon UId="35" /><NameCon UId="27" Name="SP" /></Wire>
    <Wire UId="53"><OpenCon UId="36" /><NameCon UId="27" Name="ClearFaultCMD" /></Wire>
    <Wire UId="54"><NameCon UId="27" Name="Status" /><OpenCon UId="37" /></Wire>
    <Wire UId="55"><NameCon UId="27" Name="Faulted" /><OpenCon UId="38" /></Wire>
    <Wire UId="56"><NameCon UId="27" Name="CV" /><IdentCon UId="26" /></Wire>
    <Wire UId="57"><NameCon UId="27" Name="PV" /><OpenCon UId="39" /></Wire>
  </Wires>`,
  },
];
writeXml('1_OB Call/CVAL.xml', makeOb('CVAL', 124, 'ProgramCycle', 'LAD', '', cvalUnits));

// 6f. PID [OB30] (LAD, CyclicInterrupt) — exact COHR2401 PID_Compact rungs
function makeVfdPidUnit(cfg) {
  return {
    title: cfg.pidName,
    comment: cfg.comment,
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="${cfg.vfdTag}" /><Component Name="Mode" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="${cfg.tuningTag}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="AnalogDB" /><Component Name="${cfg.sensorTag}" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="${cfg.vfdTag}" /><Component Name="A_SP" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="25"><Constant><ConstantType>Real</ConstantType><ConstantValue>0.0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="26"><Symbol><Component Name="${cfg.pidName}" /><Component Name="Output" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="27"><Constant><ConstantType>Real</ConstantType><ConstantValue>100.0</ConstantValue></Constant></Access>
    <Access Scope="LocalVariable" UId="28"><Symbol><Component Name="${cfg.tempVar}" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="29"><Symbol><Component Name="${cfg.tuningTag}" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="30"><Constant><ConstantType>Real</ConstantType><ConstantValue>0.0</ConstantValue></Constant></Access>
    <Access Scope="LocalVariable" UId="31"><Symbol><Component Name="${cfg.tempVar}" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="32"><Constant><ConstantType>Real</ConstantType><ConstantValue>50.0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="33"><Symbol><Component Name="${cfg.vfdTag}" /><Component Name="A_SP" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="34"><Symbol><Component Name="${cfg.tuningTag}" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="35"><Constant><ConstantType>Real</ConstantType><ConstantValue>0.0</ConstantValue></Constant></Access>
    <Access Scope="LocalVariable" UId="36"><Symbol><Component Name="${cfg.tempVar}" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="37"><Constant><ConstantType>Real</ConstantType><ConstantValue>50.0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="38"><Symbol><Component Name="${cfg.vfdTag}" /><Component Name="M_SP" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="39"><Symbol><Component Name="${cfg.pidName}" /><Component Name="Setpoint" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="40">
      <Symbol>
        <Component Name="SetPoint" />
        <Component Name="PID" AccessModifier="Array">
          <Access Scope="LiteralConstant"><Constant><ConstantType>DInt</ConstantType><ConstantValue>${cfg.spIndex}</ConstantValue></Constant></Access>
        </Component>
      </Symbol>
    </Access>
    <Part Name="Contact" UId="41" />
    <Part Name="Contact" UId="42" />
    <Part Name="O" UId="43"><TemplateValue Name="Card" Type="Cardinality">2</TemplateValue></Part>
    <Part Name="PID_Compact" Version="2.4" UId="44">
      <Instance Scope="GlobalVariable" UId="45"><Component Name="${cfg.pidName}" /></Instance>
    </Part>
    <Part Name="Normalize" UId="46" DisabledENO="true"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue><TemplateValue Name="DestType" Type="Type">Real</TemplateValue></Part>
    <Part Name="Contact" UId="47"><Negated Name="operand" /></Part>
    <Part Name="Scale_X" UId="48" DisabledENO="true"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue><TemplateValue Name="DestType" Type="Type">Real</TemplateValue></Part>
    <Part Name="Contact" UId="49" />
    <Part Name="Scale_X" UId="50" DisabledENO="true"><TemplateValue Name="SrcType" Type="Type">Real</TemplateValue><TemplateValue Name="DestType" Type="Type">Real</TemplateValue></Part>
    <Part Name="Move" UId="51" DisabledENO="true"><TemplateValue Name="Card" Type="Cardinality">1</TemplateValue></Part>
  </Parts>
  <Wires>
    <Wire UId="71"><Powerrail /><NameCon UId="41" Name="in" /><NameCon UId="42" Name="in" /></Wire>
    <Wire UId="72"><IdentCon UId="21" /><NameCon UId="41" Name="operand" /></Wire>
    <Wire UId="73"><NameCon UId="41" Name="out" /><NameCon UId="43" Name="in1" /></Wire>
    <Wire UId="74"><IdentCon UId="22" /><NameCon UId="42" Name="operand" /></Wire>
    <Wire UId="75"><NameCon UId="42" Name="out" /><NameCon UId="43" Name="in2" /></Wire>
    <Wire UId="76"><NameCon UId="43" Name="out" /><NameCon UId="44" Name="en" /><NameCon UId="51" Name="en" /></Wire>
    <Wire UId="77"><OpenCon UId="52" /><NameCon UId="44" Name="Setpoint" /></Wire>
    <Wire UId="78"><IdentCon UId="23" /><NameCon UId="44" Name="Input" /></Wire>
    <Wire UId="79"><OpenCon UId="53" /><NameCon UId="44" Name="Input_PER" /></Wire>
    <Wire UId="80"><OpenCon UId="54" /><NameCon UId="44" Name="Disturbance" /></Wire>
    <Wire UId="81"><OpenCon UId="55" /><NameCon UId="44" Name="ManualEnable" /></Wire>
    <Wire UId="82"><OpenCon UId="56" /><NameCon UId="44" Name="ManualValue" /></Wire>
    <Wire UId="83"><OpenCon UId="57" /><NameCon UId="44" Name="ErrorAck" /></Wire>
    <Wire UId="84"><OpenCon UId="58" /><NameCon UId="44" Name="Reset" /></Wire>
    <Wire UId="85"><OpenCon UId="59" /><NameCon UId="44" Name="ModeActivate" /></Wire>
    <Wire UId="86"><OpenCon UId="60" /><NameCon UId="44" Name="Mode" /></Wire>
    <Wire UId="87"><NameCon UId="44" Name="eno" /><NameCon UId="46" Name="en" /></Wire>
    <Wire UId="88"><NameCon UId="44" Name="ScaledInput" /><OpenCon UId="61" /></Wire>
    <Wire UId="89"><NameCon UId="44" Name="Output" /><IdentCon UId="24" /></Wire>
    <Wire UId="90"><NameCon UId="44" Name="Output_PER" /><OpenCon UId="62" /></Wire>
    <Wire UId="91"><NameCon UId="44" Name="Output_PWM" /><OpenCon UId="63" /></Wire>
    <Wire UId="92"><NameCon UId="44" Name="SetpointLimit_H" /><OpenCon UId="64" /></Wire>
    <Wire UId="93"><NameCon UId="44" Name="SetpointLimit_L" /><OpenCon UId="65" /></Wire>
    <Wire UId="94"><NameCon UId="44" Name="InputWarning_H" /><OpenCon UId="66" /></Wire>
    <Wire UId="95"><NameCon UId="44" Name="InputWarning_L" /><OpenCon UId="67" /></Wire>
    <Wire UId="96"><NameCon UId="44" Name="State" /><OpenCon UId="68" /></Wire>
    <Wire UId="97"><NameCon UId="44" Name="Error" /><OpenCon UId="69" /></Wire>
    <Wire UId="98"><NameCon UId="44" Name="ErrorBits" /><OpenCon UId="70" /></Wire>
    <Wire UId="99"><IdentCon UId="25" /><NameCon UId="46" Name="min" /></Wire>
    <Wire UId="100"><IdentCon UId="26" /><NameCon UId="46" Name="value" /></Wire>
    <Wire UId="101"><IdentCon UId="27" /><NameCon UId="46" Name="max" /></Wire>
    <Wire UId="102"><NameCon UId="46" Name="eno" /><NameCon UId="47" Name="in" /><NameCon UId="49" Name="in" /></Wire>
    <Wire UId="103"><NameCon UId="46" Name="out" /><IdentCon UId="28" /></Wire>
    <Wire UId="104"><IdentCon UId="29" /><NameCon UId="47" Name="operand" /></Wire>
    <Wire UId="105"><NameCon UId="47" Name="out" /><NameCon UId="48" Name="en" /></Wire>
    <Wire UId="106"><IdentCon UId="30" /><NameCon UId="48" Name="min" /></Wire>
    <Wire UId="107"><IdentCon UId="31" /><NameCon UId="48" Name="value" /></Wire>
    <Wire UId="108"><IdentCon UId="32" /><NameCon UId="48" Name="max" /></Wire>
    <Wire UId="109"><NameCon UId="48" Name="out" /><IdentCon UId="33" /></Wire>
    <Wire UId="110"><IdentCon UId="34" /><NameCon UId="49" Name="operand" /></Wire>
    <Wire UId="111"><NameCon UId="49" Name="out" /><NameCon UId="50" Name="en" /></Wire>
    <Wire UId="112"><IdentCon UId="35" /><NameCon UId="50" Name="min" /></Wire>
    <Wire UId="113"><IdentCon UId="36" /><NameCon UId="50" Name="value" /></Wire>
    <Wire UId="114"><IdentCon UId="37" /><NameCon UId="50" Name="max" /></Wire>
    <Wire UId="115"><NameCon UId="50" Name="out" /><IdentCon UId="38" /></Wire>
    <Wire UId="116"><IdentCon UId="39" /><NameCon UId="51" Name="in" /></Wire>
    <Wire UId="117"><NameCon UId="51" Name="out1" /><IdentCon UId="40" /></Wire>
  </Wires>`,
  };
}

const valvePidUnit = {
  title: 'B1F_TCV10602_PID',
  comment: 'PCW PHE Outlet Supply Temp PID (TT-10602 -> TCV-10602)',
  body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="B1F_TCV10602" /><Component Name="Mode" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="AnalogDB" /><Component Name="B1F_TT10602" /><Component Name="PV" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="B1F_TCV10602_PID" /><Component Name="Output" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_TCV10602" /><Component Name="A_SP" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="25"><Symbol><Component Name="B1F_TCV10602_PID" /><Component Name="Setpoint" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="26">
      <Symbol>
        <Component Name="SetPoint" />
        <Component Name="PID" AccessModifier="Array">
          <Access Scope="LiteralConstant"><Constant><ConstantType>DInt</ConstantType><ConstantValue>2</ConstantValue></Constant></Access>
        </Component>
      </Symbol>
    </Access>
    <Part Name="Contact" UId="27" />
    <Part Name="PID_Compact" Version="2.4" UId="28">
      <Instance Scope="GlobalVariable" UId="29"><Component Name="B1F_TCV10602_PID" /></Instance>
    </Part>
    <Part Name="Move" UId="30" DisabledENO="true"><TemplateValue Name="Card" Type="Cardinality">1</TemplateValue></Part>
    <Part Name="Move" UId="31" DisabledENO="true"><TemplateValue Name="Card" Type="Cardinality">1</TemplateValue></Part>
  </Parts>
  <Wires>
    <Wire UId="52"><Powerrail /><NameCon UId="27" Name="in" /></Wire>
    <Wire UId="53"><IdentCon UId="21" /><NameCon UId="27" Name="operand" /></Wire>
    <Wire UId="54"><NameCon UId="27" Name="out" /><NameCon UId="28" Name="en" /><NameCon UId="30" Name="en" /><NameCon UId="31" Name="en" /></Wire>
    <Wire UId="55"><OpenCon UId="32" /><NameCon UId="28" Name="Setpoint" /></Wire>
    <Wire UId="56"><IdentCon UId="22" /><NameCon UId="28" Name="Input" /></Wire>
    <Wire UId="57"><OpenCon UId="33" /><NameCon UId="28" Name="Input_PER" /></Wire>
    <Wire UId="58"><OpenCon UId="34" /><NameCon UId="28" Name="Disturbance" /></Wire>
    <Wire UId="59"><OpenCon UId="35" /><NameCon UId="28" Name="ManualEnable" /></Wire>
    <Wire UId="60"><OpenCon UId="36" /><NameCon UId="28" Name="ManualValue" /></Wire>
    <Wire UId="61"><OpenCon UId="37" /><NameCon UId="28" Name="ErrorAck" /></Wire>
    <Wire UId="62"><OpenCon UId="38" /><NameCon UId="28" Name="Reset" /></Wire>
    <Wire UId="63"><OpenCon UId="39" /><NameCon UId="28" Name="ModeActivate" /></Wire>
    <Wire UId="64"><OpenCon UId="40" /><NameCon UId="28" Name="Mode" /></Wire>
    <Wire UId="65"><NameCon UId="28" Name="ScaledInput" /><OpenCon UId="41" /></Wire>
    <Wire UId="66"><NameCon UId="28" Name="Output" /><OpenCon UId="42" /></Wire>
    <Wire UId="67"><NameCon UId="28" Name="Output_PER" /><OpenCon UId="43" /></Wire>
    <Wire UId="68"><NameCon UId="28" Name="Output_PWM" /><OpenCon UId="44" /></Wire>
    <Wire UId="69"><NameCon UId="28" Name="SetpointLimit_H" /><OpenCon UId="45" /></Wire>
    <Wire UId="70"><NameCon UId="28" Name="SetpointLimit_L" /><OpenCon UId="46" /></Wire>
    <Wire UId="71"><NameCon UId="28" Name="InputWarning_H" /><OpenCon UId="47" /></Wire>
    <Wire UId="72"><NameCon UId="28" Name="InputWarning_L" /><OpenCon UId="48" /></Wire>
    <Wire UId="73"><NameCon UId="28" Name="State" /><OpenCon UId="49" /></Wire>
    <Wire UId="74"><NameCon UId="28" Name="Error" /><OpenCon UId="50" /></Wire>
    <Wire UId="75"><NameCon UId="28" Name="ErrorBits" /><OpenCon UId="51" /></Wire>
    <Wire UId="76"><IdentCon UId="23" /><NameCon UId="30" Name="in" /></Wire>
    <Wire UId="77"><NameCon UId="30" Name="out1" /><IdentCon UId="24" /></Wire>
    <Wire UId="78"><IdentCon UId="25" /><NameCon UId="31" Name="in" /></Wire>
    <Wire UId="79"><NameCon UId="31" Name="out1" /><IdentCon UId="26" /></Wire>
  </Wires>`,
};

const pidTempXml = `    <Member Name="B1F_P601_TEMP" Datatype="Real" />
    <Member Name="B1F_FA11002A_TEMP" Datatype="Real" />`;

writeXml('1_OB Call/PID.xml', makeOb('PID', 30, 'CyclicInterrupt', 'LAD', pidTempXml, [
  makeVfdPidUnit({
    pidName: 'B1F_P601_PID', vfdTag: 'B1F_P601', tuningTag: 'B1F_P601_TUNING',
    sensorTag: 'B1F_DPT10601', tempVar: 'B1F_P601_TEMP', spIndex: 1,
    comment: 'PCW Diff Pressure PID (DPT-10601 -> P-601 VFD)',
  }),
  valvePidUnit,
  makeVfdPidUnit({
    pidName: 'B1F_FA11002A_PID', vfdTag: 'B1F_FA11002A', tuningTag: 'B1F_FA11002A_TUNING',
    sensorTag: 'B1F_PIT11003', tempVar: 'B1F_FA11002A_TEMP', spIndex: 3,
    comment: 'GEX Duct Static Pressure PID (PIT-11003 -> FA-11002A VFD)',
  }),
]));

// 6g. Initilize [OB100] (LAD, Startup) — exact COHR2401 spelling "Initilize"
const initUnits = [
  {
    title: 'Enable PCW & EXH System Controls on Startup',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="AlwaysTRUE" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="ControlDB" /><Component Name="PCW" /><Component Name="Command" /><Component Name="Enable" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="ControlDB" /><Component Name="EXH" /><Component Name="Command" /><Component Name="Enable" /></Symbol></Access>
    <Part Name="Contact" UId="24" />
    <Part Name="SCoil" UId="25" />
    <Part Name="SCoil" UId="26" />
  </Parts>
  <Wires>
    <Wire UId="27"><Powerrail /><NameCon UId="24" Name="in" /></Wire>
    <Wire UId="28"><IdentCon UId="21" /><NameCon UId="24" Name="operand" /></Wire>
    <Wire UId="29"><NameCon UId="24" Name="out" /><NameCon UId="25" Name="in" /><NameCon UId="26" Name="in" /></Wire>
    <Wire UId="30"><IdentCon UId="22" /><NameCon UId="25" Name="operand" /></Wire>
    <Wire UId="31"><IdentCon UId="23" /><NameCon UId="26" Name="operand" /></Wire>
  </Wires>`,
  },
  {
    title: 'Initialize VFD MaxReal = 50.0 Hz (P-601 & FA-11002A)',
    body: `  <Parts>
    <Access Scope="LiteralConstant" UId="21"><Constant><ConstantType>Real</ConstantType><ConstantValue>50.0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="B1F_P601" /><Component Name="MaxReal" /></Symbol></Access>
    <Access Scope="LiteralConstant" UId="23"><Constant><ConstantType>Real</ConstantType><ConstantValue>50.0</ConstantValue></Constant></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="B1F_FA11002A" /><Component Name="MaxReal" /></Symbol></Access>
    <Part Name="Move" UId="25" DisabledENO="true"><TemplateValue Name="Card" Type="Cardinality">1</TemplateValue></Part>
    <Part Name="Move" UId="26" DisabledENO="true"><TemplateValue Name="Card" Type="Cardinality">1</TemplateValue></Part>
  </Parts>
  <Wires>
    <Wire UId="27"><Powerrail /><NameCon UId="25" Name="en" /><NameCon UId="26" Name="en" /></Wire>
    <Wire UId="28"><IdentCon UId="21" /><NameCon UId="25" Name="in" /></Wire>
    <Wire UId="29"><NameCon UId="25" Name="out1" /><IdentCon UId="22" /></Wire>
    <Wire UId="30"><IdentCon UId="23" /><NameCon UId="26" Name="in" /></Wire>
    <Wire UId="31"><NameCon UId="26" Name="out1" /><IdentCon UId="24" /></Wire>
  </Wires>`,
  },
];
writeXml('1_OB Call/Initilize.xml', makeOb('Initilize', 100, 'Startup', 'LAD', '', initUnits));

// 6h. Miscellaneous [OB123] (LAD, ProgramCycle)
const miscUnits = [
  {
    title: 'PLC Heartbeat & Common Fault Summary',
    body: `  <Parts>
    <Access Scope="GlobalVariable" UId="21"><Symbol><Component Name="B1F_P601" /><Component Name="Faulted" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="22"><Symbol><Component Name="ControlDB" /><Component Name="PCW" /><Component Name="Condition" /><Component Name="Faulted" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="23"><Symbol><Component Name="B1F_FA11002A" /><Component Name="Faulted" /></Symbol></Access>
    <Access Scope="GlobalVariable" UId="24"><Symbol><Component Name="ControlDB" /><Component Name="EXH" /><Component Name="Condition" /><Component Name="Faulted" /></Symbol></Access>
    <Part Name="Contact" UId="25" />
    <Part Name="Coil" UId="26" />
    <Part Name="Contact" UId="27" />
    <Part Name="Coil" UId="28" />
  </Parts>
  <Wires>
    <Wire UId="29"><Powerrail /><NameCon UId="25" Name="in" /><NameCon UId="27" Name="in" /></Wire>
    <Wire UId="30"><IdentCon UId="21" /><NameCon UId="25" Name="operand" /></Wire>
    <Wire UId="31"><NameCon UId="25" Name="out" /><NameCon UId="26" Name="in" /></Wire>
    <Wire UId="32"><IdentCon UId="22" /><NameCon UId="26" Name="operand" /></Wire>
    <Wire UId="33"><IdentCon UId="23" /><NameCon UId="27" Name="operand" /></Wire>
    <Wire UId="34"><NameCon UId="27" Name="out" /><NameCon UId="28" Name="in" /></Wire>
    <Wire UId="35"><IdentCon UId="24" /><NameCon UId="28" Name="operand" /></Wire>
  </Wires>`,
  },
];
writeXml('1_OB Call/Miscellaneous.xml', makeOb('Miscellaneous', 123, 'ProgramCycle', 'LAD', '', miscUnits));

console.log('\nDONE! All COHR2401-standard GJS2501 TIA V18 XMLs generated in:', OUT_DIR);
